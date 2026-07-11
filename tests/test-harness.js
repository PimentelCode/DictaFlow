// injected test harness for DictaFlow
(function() {
  // Mock window.alert and window.confirm to prevent blocking the UI loop
  window.alertHistory = [];
  window.alert = function(msg) {
    window.alertHistory.push(msg);
    console.log(`[ALERT_MOCKED] ${msg}`);
  };

  window.confirmResult = true;
  window.confirmHistory = [];
  window.confirm = function(msg) {
    window.confirmHistory.push(msg);
    console.log(`[CONFIRM_MOCKED] ${msg}`);
    return window.confirmResult;
  };

  // Helper functions
  const helpers = {
    sleep: function(ms) {
      return new Promise(resolve => setTimeout(resolve, ms));
    },
    
    click: async function(selectorOrEl) {
      const el = typeof selectorOrEl === 'string' ? document.querySelector(selectorOrEl) : selectorOrEl;
      if (!el) throw new Error(`click target element not found: ${selectorOrEl}`);
      el.click();
      await this.sleep(50);
    },

    setValueReact: function(selectorOrEl, value) {
      const el = typeof selectorOrEl === 'string' ? document.querySelector(selectorOrEl) : selectorOrEl;
      if (!el) throw new Error(`setValueReact target element not found: ${selectorOrEl}`);
      
      const prototype = el.tagName === 'SELECT' ? window.HTMLSelectElement.prototype : window.HTMLInputElement.prototype;
      const nativeSetter = Object.getOwnPropertyDescriptor(prototype, 'value').set;
      
      nativeSetter.call(el, value);
      const event = new Event('change', { bubbles: true });
      el.dispatchEvent(event);
    },

    waitFor: async function(conditionFnOrSelector, timeout = 5000) {
      const start = Date.now();
      while (Date.now() - start < timeout) {
        let satisfied = false;
        if (typeof conditionFnOrSelector === 'string') {
          satisfied = !!document.querySelector(conditionFnOrSelector);
        } else if (typeof conditionFnOrSelector === 'function') {
          satisfied = await conditionFnOrSelector();
        }
        if (satisfied) return;
        await this.sleep(50);
      }
      throw new Error(`Timeout waiting for condition: ${conditionFnOrSelector}`);
    },

    waitForText: async function(selector, text, timeout = 5000) {
      const start = Date.now();
      while (Date.now() - start < timeout) {
        const el = document.querySelector(selector);
        if (el && el.textContent.includes(text)) {
          return el;
        }
        await this.sleep(50);
      }
      throw new Error(`Timeout waiting for text "${text}" inside selector "${selector}"`);
    }
  };

  // Expose the runner
  window.startTestRunner = async function() {
    console.log("Starting E2E test runner inside renderer...");
    
    if (!window.testCases || window.testCases.length === 0) {
      console.error("No test cases found in window.testCases!");
      const failedResults = {
        total: 0,
        passed: 0,
        failed: 1,
        tests: [{ id: "SETUP_ERROR", name: "Load test cases", status: "fail", error: "window.testCases not found" }]
      };
      console.log(`TEST_RESULTS: ${JSON.stringify(failedResults)}`);
      return;
    }

    const results = {
      total: window.testCases.length,
      passed: 0,
      failed: 0,
      tests: []
    };

    // Sequentially run each test case
    for (const tc of window.testCases) {
      console.log(`TEST_START: ${tc.id} - ${tc.name}`);
      try {
        // Run test logic
        await tc.fn(helpers);
        
        results.passed++;
        results.tests.push({
          id: tc.id,
          name: tc.name,
          status: "pass"
        });
        console.log(`TEST_PASS: ${tc.id}`);
      } catch (err) {
        results.failed++;
        results.tests.push({
          id: tc.id,
          name: tc.name,
          status: "fail",
          error: err.message
        });
        console.log(`TEST_FAIL: ${tc.id} - ${err.message}`);
        console.error(err);
      }
      
      // Brief pause between tests
      await helpers.sleep(100);
    }

    console.log(`TEST_RESULTS: ${JSON.stringify(results)}`);
  };
})();
