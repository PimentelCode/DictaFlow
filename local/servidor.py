"""Motor local do DictaFlow: transcreve com faster-whisper no PC, sem API e sem custo.

GET  /health      200 quando o modelo esta carregado (o app espera isso antes de mandar audio)
POST /transcribe  corpo = audio cru (webm/ogg/wav); header X-Vocab = termos (URL-encoded, opcional)

Escuta so em 127.0.0.1. O app (src/ai.js) sobe este processo sozinho e o fecha ao sair.
Instalar: pip install -r local/requirements.txt  (precisa do ffmpeg no PATH)
"""
import importlib.util
import json
import os
import subprocess
import sys
from http.server import BaseHTTPRequestHandler, HTTPServer
from urllib.parse import unquote

import numpy as np

PORT = int(os.environ.get("DICTAFLOW_PORT", "8765"))
MODEL = os.environ.get("DICTAFLOW_MODEL", "large-v3-turbo")
NO_WINDOW = getattr(subprocess, "CREATE_NO_WINDOW", 0)  # pythonw + ffmpeg nao pisca console


def log(*args):
    print(*args, flush=True)


def add_cuda_dlls():
    """As DLLs CUDA do pip (nvidia-cublas/cudnn) ficam em site-packages/nvidia/*/bin; o Windows nao acha sozinho."""
    spec = importlib.util.find_spec("nvidia")
    if not spec or not spec.submodule_search_locations:
        return
    for root in spec.submodule_search_locations:
        for lib in os.listdir(root):
            bin_dir = os.path.join(root, lib, "bin")
            if os.path.isdir(bin_dir):
                os.add_dll_directory(bin_dir)
                os.environ["PATH"] = bin_dir + os.pathsep + os.environ["PATH"]


def load_model():
    from faster_whisper import WhisperModel

    try:
        model = WhisperModel(MODEL, device="cuda", compute_type="float16")
        # Roda uma vez ja: DLL faltando ou GPU sem suporte falha aqui, nao no 1o ditado.
        list(model.transcribe(np.zeros(16000, dtype=np.float32), language="pt")[0])
        return model, "cuda"
    except Exception as err:  # sem GPU utilizavel: CPU int8 ainda fica em poucos segundos
        log("GPU indisponivel, usando CPU:", err)
        return WhisperModel(MODEL, device="cpu", compute_type="int8"), "cpu"


def decode(audio_bytes):
    # ffmpeg em vez do decode_audio do faster-whisper: o `av` instalado ja quebrou nele.
    pcm = subprocess.run(
        ["ffmpeg", "-v", "error", "-i", "pipe:0", "-f", "s16le", "-ac", "1", "-ar", "16000", "pipe:1"],
        input=audio_bytes, capture_output=True, check=True, creationflags=NO_WINDOW,
    ).stdout
    return np.frombuffer(pcm, np.int16).astype(np.float32) / 32768.0


def transcribe(model, audio_bytes, vocab):
    segments, _ = model.transcribe(
        decode(audio_bytes),
        language="pt",
        beam_size=5,
        # VAD padrao (0.5) joga fora fala baixa inteira; 0.1 ainda corta silencio e evita "se inscreva no canal".
        vad_filter=True,
        vad_parameters={"threshold": 0.1},
        initial_prompt=vocab or None,  # vocabulario do usuario: Whisper acerta nome/sigla
        condition_on_previous_text=False,  # evita laco de frase repetida
    )
    return " ".join(s.text.strip() for s in segments).strip()


def make_handler(model, device):
    class Handler(BaseHTTPRequestHandler):
        def reply(self, code, body, ctype="text/plain; charset=utf-8"):
            data = body.encode("utf-8")
            self.send_response(code)
            self.send_header("Content-Type", ctype)
            self.send_header("Content-Length", str(len(data)))
            self.end_headers()
            self.wfile.write(data)

        def do_GET(self):
            if self.path == "/health":
                self.reply(200, json.dumps({"model": MODEL, "device": device}), "application/json")
            else:
                self.reply(404, "not found")

        def do_POST(self):
            if self.path != "/transcribe":
                return self.reply(404, "not found")
            try:
                audio = self.rfile.read(int(self.headers.get("Content-Length") or 0))
                if not audio:
                    return self.reply(400, "audio vazio")
                self.reply(200, transcribe(model, audio, unquote(self.headers.get("X-Vocab", ""))))
            except subprocess.CalledProcessError as err:
                self.reply(400, "ffmpeg nao leu o audio: " + err.stderr.decode("utf-8", "replace")[-300:])
            except Exception as err:
                log("erro:", repr(err))
                self.reply(500, str(err))

        def log_message(self, *args):
            pass  # sem log por requisicao

    return Handler


def main():
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    add_cuda_dlls()
    model, device = load_model()
    # HTTPServer de uma thread: um ditado por vez na GPU. So abre a porta com o modelo pronto.
    server = HTTPServer(("127.0.0.1", PORT), make_handler(model, device))
    log(f"pronto: {MODEL} em {device}, porta {PORT}")
    server.serve_forever()


if __name__ == "__main__":
    main()
