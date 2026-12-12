"""Motor local do DictaFlow: transcreve com faster-whisper no PC, sem API e sem custo.

GET  /health      200 com o modelo pronto; 503 {"estado": "baixando"|"carregando"} enquanto sobe
POST /transcribe  corpo = audio cru (webm/ogg/wav); header X-Vocab = termos (URL-encoded, opcional)

Escuta so em 127.0.0.1. O app (src/ai.js) sobe este processo sozinho e o fecha ao sair.
Instalar: pip install -r local/requirements.txt  (precisa do ffmpeg no PATH)
"""
import importlib.util
import json
import os
import subprocess
import sys
import threading
import time
from http.server import BaseHTTPRequestHandler, HTTPServer
from urllib.parse import unquote

import numpy as np

PORT = int(os.environ.get("DICTAFLOW_PORT", "8765"))
MODEL = os.environ.get("DICTAFLOW_MODEL", "large-v3-turbo")
NO_WINDOW = getattr(subprocess, "CREATE_NO_WINDOW", 0)  # pythonw + ffmpeg nao pisca console
STATE = {"estado": "carregando", "model": None, "device": None}


def log(*args):
    print(time.strftime("%H:%M:%S"), *args, flush=True)  # hora em cada linha: partida lenta mostra onde parou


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


def model_path():
    """Pasta do modelo. So vai a internet se ele faltar no PC (1,5 GB no turbo): antes conferia o Hub a cada partida."""
    if os.path.isdir(MODEL):
        return MODEL
    from faster_whisper.utils import download_model

    try:
        return download_model(MODEL, local_files_only=True)
    except Exception:
        STATE["estado"] = "baixando"
        log(f"modelo {MODEL} nao esta no PC: baixando (so desta vez)")
        return download_model(MODEL)


def load_model(path):
    from faster_whisper import WhisperModel

    try:
        model = WhisperModel(path, device="cuda", compute_type="float16")
        # Roda uma vez ja: DLL faltando ou GPU sem suporte falha aqui, nao no 1o ditado.
        list(model.transcribe(np.zeros(16000, dtype=np.float32), language="pt")[0])
        return model, "cuda"
    except Exception as err:  # sem GPU utilizavel: CPU int8 ainda fica em poucos segundos
        log("GPU indisponivel, usando CPU:", err)
        return WhisperModel(path, device="cpu", compute_type="int8"), "cpu"


def prepare():
    """Roda em segundo plano com a porta ja aberta: o app pergunta o estado e avisa quem esta esperando."""
    try:
        path = model_path()
        STATE["estado"] = "carregando"
        log("carregando o modelo na memoria")
        STATE["model"], STATE["device"] = load_model(path)
        STATE["estado"] = "pronto"
        log(f"pronto: {MODEL} em {STATE['device']}, porta {PORT}")
    except Exception as err:  # sem internet para baixar, disco cheio...: o app ve o processo morto e mostra o log
        log("nao deu para preparar o modelo:", repr(err))
        os._exit(1)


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


def make_handler():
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
                ready = STATE["estado"] == "pronto"
                body = {"estado": STATE["estado"], "model": MODEL, "device": STATE["device"]}
                self.reply(200 if ready else 503, json.dumps(body), "application/json")
            else:
                self.reply(404, "not found")

        def do_POST(self):
            if self.path != "/transcribe":
                return self.reply(404, "not found")
            if STATE["estado"] != "pronto":
                return self.reply(503, "motor local ainda " + STATE["estado"])
            try:
                audio = self.rfile.read(int(self.headers.get("Content-Length") or 0))
                if not audio:
                    return self.reply(400, "audio vazio")
                self.reply(200, transcribe(STATE["model"], audio, unquote(self.headers.get("X-Vocab", ""))))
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
    # HTTPServer de uma thread: um ditado por vez na GPU. A porta abre ja; o modelo sobe ao lado.
    server = HTTPServer(("127.0.0.1", PORT), make_handler())
    log(f"porta {PORT} aberta, preparando {MODEL}")
    threading.Thread(target=prepare, daemon=True).start()
    server.serve_forever()


if __name__ == "__main__":
    main()
