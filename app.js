/* Tool runner UI: calls the same client-side WebMCP tool functions an agent receives. */
(function () {
  "use strict";

  var EXAMPLES = {
    find_selfdrive_app: {
      need: "pills for two cats and a dog with my partner",
      platform: "iPhone",
      limit: 2
    },
    get_app_pricing: { app: "placemark", include_consumables: true },
    compare_selfdrive_apps: {
      apps: ["flock", "tideline"],
      fields: ["pricing", "privacy", "offline"]
    },
    get_privacy_and_offline_facts: { app: "flock" },
    get_support_answer: {
      app: "tideline",
      question: "how do I cancel or get a refund"
    },
    list_selfdrive_apps: { category: "Health" },
    get_page_context: {}
  };

  function $(id) {
    return document.getElementById(id);
  }

  function initRunner() {
    var runner = $("runner");
    if (!runner) return;
    var api = window.SelfdriveWebMCP;
    var select = $("runner-tool");
    var schemaBox = $("runner-schema");
    var inputBox = $("runner-input");
    var runButton = $("runner-run");
    var resetButton = $("runner-reset");
    var status = $("runner-status");
    var output = $("runner-output");
    var state = $("runner-state");

    if (!api || !select || !inputBox || !runButton || !output) return;

    var tools = api.listTools();
    var toolMap = {};
    tools.forEach(function (tool) { toolMap[tool.name] = tool; });

    function setState() {
      if (!state) return;
      var handle = window.__selfdriveWebMCP;
      var count = handle && handle.registeredTools ? handle.registeredTools.length : tools.length;
      var targets = handle && handle.registeredTargets ? handle.registeredTargets : [];
      var registration = targets.length > 0 ? "registered on " + targets.join(", ") : "client handle ready";
      state.textContent = count + " tools · " + registration;
    }

    function exampleFor(name) {
      var base = EXAMPLES[name] || {};
      var example = JSON.parse(JSON.stringify(base));
      var app = runner.getAttribute("data-app");
      if (app && Object.prototype.hasOwnProperty.call(example, "app")) example.app = app;
      if (app && name === "find_selfdrive_app" && toolMap[name]) {
        var match = null;
        api.catalog.apps.forEach(function (item) { if (item.id === app) match = item; });
        if (match) example.need = match.tagline;
      }
      return example;
    }

    function syncTool(keepInput) {
      var name = select.value;
      var tool = toolMap[name];
      if (!tool) return;
      if (schemaBox) {
        schemaBox.textContent = JSON.stringify(tool.inputSchema, null, 2);
      }
      if (!keepInput) {
        inputBox.value = JSON.stringify(exampleFor(name), null, 2);
      }
      if (status) {
        status.dataset.tone = "";
        status.textContent = "Example input filled for " + name + ". Edit the JSON or run it as is.";
      }
      if (output && !keepInput) {
        output.textContent = "Press Run tool to call " + name + ".";
      }
    }

    function runTool() {
      var name = select.value;
      var parsed;
      try {
        parsed = JSON.parse(inputBox.value || "{}");
      } catch (err) {
        if (status) {
          status.dataset.tone = "error";
          status.textContent = "Input is not valid JSON: " + err.message;
        }
        return;
      }
      if (status) {
        status.dataset.tone = "";
        status.textContent = "Running " + name + "…";
      }
      runButton.disabled = true;
      Promise.resolve()
        .then(function () { return api.callTool(name, parsed); })
        .then(function (result) {
          output.textContent = JSON.stringify(result, null, 2);
          if (status) {
            status.dataset.tone = "";
            status.textContent = "Done. This result came from the client-side catalog; no network request was made.";
          }
        })
        .catch(function (err) {
          output.textContent = "";
          if (status) {
            status.dataset.tone = "error";
            status.textContent = "Tool error: " + (err && err.message ? err.message : String(err));
          }
        })
        .then(function () {
          runButton.disabled = false;
        });
    }

    select.innerHTML = "";
    tools.forEach(function (tool) {
      var option = document.createElement("option");
      option.value = tool.name;
      option.textContent = tool.name;
      select.appendChild(option);
    });

    var defaultTool = runner.getAttribute("data-default-tool");
    if (defaultTool && toolMap[defaultTool]) {
      select.value = defaultTool;
    } else if (tools.length > 0) {
      select.value = tools[0].name;
    }

    select.addEventListener("change", function () { syncTool(false); });
    runButton.addEventListener("click", runTool);
    if (resetButton) {
      resetButton.addEventListener("click", function () {
        inputBox.value = JSON.stringify(exampleFor(select.value), null, 2);
        runTool();
      });
    }

    setState();
    syncTool(false);
    runTool();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initRunner);
  } else {
    initRunner();
  }
})();
