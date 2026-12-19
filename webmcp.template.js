/*
 * Selfdrive WebMCP client-side agent tools.
 * W3C WebMCP Draft compatible runtime with zero dependencies.
 *
 * Exposes seven read-only JSON-Schema tools over the verified Selfdrive app
 * catalog. Supports:
 *   - window.toolManager.registerTool (W3C WebMCP Draft, December 2026)
 *   - document.modelContext.registerTool / navigator.modelContext.registerTool (2026-11 draft)
 *   - navigator.modelContext.provideContext (older implementation fallback)
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory(root);
  } else {
    root.SelfdriveWebMCP = factory(root);
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function (root) {
  "use strict";

  var VERSION = "1.0.0";
  var SPEC = "W3C WebML CG WebMCP Draft (December 2026; ModelContext.registerTool and toolManager.registerTool)";
  var TOOLS = /*__TOOLS_JSON__*/;
  var CATALOG = /*__CATALOG_JSON__*/;
  var SNAPSHOT_DATE = CATALOG.snapshot_date;
  var APP_IDS = CATALOG.apps.map(function (app) { return app.id; });
  var APP_BY_ID = {};
  CATALOG.apps.forEach(function (app) { APP_BY_ID[app.id] = app; });
  var TOOL_BY_NAME = {};
  TOOLS.forEach(function (tool) { TOOL_BY_NAME[tool.name] = tool; });
  var activeRegistration = null;

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function normalizeText(value) {
    return " " + String(value || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim() + " ";
  }

  function tokensOf(value) {
    return String(value || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim().split(/\s+/).filter(function (token) {
      return token.length >= 2;
    });
  }

  function priceDisplay(plan) {
    var amount = "$" + Number(plan.price_usd).toFixed(2);
    if (plan.interval === "one-time") return amount + " one-time";
    if (plan.interval === "week") return amount + "/week";
    if (plan.interval === "month") return amount + "/month";
    if (plan.interval === "year") return amount + "/year";
    return amount + "/" + String(plan.interval || "purchase");
  }

  function pricingView(app, includeConsumables) {
    var view = {
      app: app.id,
      name: app.name,
      app_store_url: app.app_store_url,
      website_url: app.website_url,
      currency: app.pricing.currency,
      us_app_store_download_usd: app.pricing.us_app_store_download_usd,
      free_tier: app.pricing.free_tier,
      billing: app.pricing.billing,
      plans: (app.pricing.plans || []).map(function (plan) {
        return {
          id: plan.id,
          name: plan.name,
          price_usd: plan.price_usd,
          price_display: priceDisplay(plan),
          interval: plan.interval,
          trial_days: plan.trial_days,
          summary: plan.summary
        };
      }),
      source_url: app.pricing.source_url,
      source_checked: app.pricing.source_checked
    };
    if (includeConsumables) {
      view.consumables = (app.pricing.consumables || []).map(function (item) {
        return {
          id: item.id,
          name: item.name,
          price_usd: item.price_usd,
          price_display: "$" + Number(item.price_usd).toFixed(2),
          amount: item.amount
        };
      });
    }
    return view;
  }

  function compactPlans(app) {
    return (app.pricing.plans || []).map(function (plan) {
      return {
        name: plan.name,
        price_usd: plan.price_usd,
        price_display: priceDisplay(plan),
        interval: plan.interval,
        trial_days: plan.trial_days
      };
    });
  }

  function supportContact(app) {
    return {
      app: app.id,
      name: app.name,
      support_url: app.support_url,
      support_emails: app.support_emails,
      support_response: app.support_response,
      privacy_url: app.privacy_url,
      terms_url: app.terms_url
    };
  }

  function selectApps(appId) {
    if (!appId) return CATALOG.apps.slice();
    return [APP_BY_ID[appId]];
  }

  // ---- Minimal JSON Schema validation (the subset used by tools.json) --------
  function schemaError(message) {
    return new TypeError(message);
  }

  function validateSchema(schema, value, path) {
    if (!schema) return;
    if (schema.type === "object") {
      if (typeof value !== "object" || value === null || Array.isArray(value)) {
        throw schemaError(path + " must be an object");
      }
      var props = schema.properties || {};
      var required = schema.required || [];
      for (var i = 0; i < required.length; i += 1) {
        if (!Object.prototype.hasOwnProperty.call(value, required[i])) {
          throw schemaError(path + "." + required[i] + " is required");
        }
      }
      if (schema.additionalProperties === false) {
        Object.keys(value).forEach(function (key) {
          if (!Object.prototype.hasOwnProperty.call(props, key)) {
            throw schemaError(path + "." + key + " is not a supported field");
          }
        });
      }
      Object.keys(value).forEach(function (key) {
        if (Object.prototype.hasOwnProperty.call(props, key)) {
          validateSchema(props[key], value[key], path + "." + key);
        }
      });
      return;
    }
    if (schema.type === "string") {
      if (typeof value !== "string") throw schemaError(path + " must be a string");
      if (typeof schema.minLength === "number" && value.trim().length < schema.minLength) {
        throw schemaError(path + " must be at least " + schema.minLength + " characters");
      }
      if (typeof schema.maxLength === "number" && value.length > schema.maxLength) {
        throw schemaError(path + " must be at most " + schema.maxLength + " characters");
      }
    } else if (schema.type === "integer") {
      if (typeof value !== "number" || !Number.isInteger(value)) {
        throw schemaError(path + " must be an integer");
      }
      if (typeof schema.minimum === "number" && value < schema.minimum) {
        throw schemaError(path + " must be at least " + schema.minimum);
      }
      if (typeof schema.maximum === "number" && value > schema.maximum) {
        throw schemaError(path + " must be at most " + schema.maximum);
      }
    } else if (schema.type === "number") {
      if (typeof value !== "number" || !isFinite(value)) throw schemaError(path + " must be a number");
    } else if (schema.type === "boolean") {
      if (typeof value !== "boolean") throw schemaError(path + " must be a boolean");
    } else if (schema.type === "array") {
      if (!Array.isArray(value)) throw schemaError(path + " must be an array");
      if (typeof schema.minItems === "number" && value.length < schema.minItems) {
        throw schemaError(path + " must contain at least " + schema.minItems + " items");
      }
      if (typeof schema.maxItems === "number" && value.length > schema.maxItems) {
        throw schemaError(path + " must contain at most " + schema.maxItems + " items");
      }
      if (schema.uniqueItems) {
        var seen = {};
        value.forEach(function (item) {
          var key = JSON.stringify(item);
          if (seen[key]) throw schemaError(path + " items must be unique");
          seen[key] = true;
        });
      }
      if (schema.items) {
        value.forEach(function (item, index) {
          validateSchema(schema.items, item, path + "[" + index + "]");
        });
      }
    }
    if (schema.enum && schema.enum.indexOf(value) === -1) {
      throw schemaError(path + " must be one of: " + schema.enum.join(", "));
    }
  }

  // ---- Tool handlers (all pure, deterministic, client-side) ------------------
  var STOP_WORDS = {
    a: true, an: true, and: true, are: true, as: true, at: true, be: true, before: true, by: true, can: true,
    do: true, does: true, for: true, from: true, get: true, has: true, have: true, how: true, i: true,
    in: true, is: true, it: true, me: true, my: true, of: true, on: true, or: true, our: true, should: true,
    that: true, the: true, their: true, them: true, there: true, these: true, they: true, this: true, to: true,
    use: true, want: true, what: true, when: true, where: true, which: true, who: true, why: true, with: true,
    you: true, your: true
  };

  var handlers = {
    find_selfdrive_app: function (input) {
      var platform = input.platform || "iPhone";
      var limit = typeof input.limit === "number" ? input.limit : 2;
      var normalizedNeed = normalizeText(input.need);
      var needTokens = tokensOf(input.need);
      var scored = CATALOG.apps.map(function (app, index) {
        var score = 0;
        var matched = [];
        (app.match_keywords || []).forEach(function (keyword) {
          var key = normalizeText(keyword).trim();
          if (!key) return;
          if (key.indexOf(" ") !== -1) {
            if (normalizedNeed.indexOf(" " + key + " ") !== -1) {
              score += 4;
              if (matched.indexOf(keyword) === -1) matched.push(keyword);
            }
          } else if (needTokens.indexOf(key) !== -1) {
            score += 2;
            if (matched.indexOf(keyword) === -1) matched.push(keyword);
          }
        });
        return { app: app, score: score, matched: matched.slice(0, 8), index: index };
      });
      scored.sort(function (a, b) { return b.score - a.score || a.index - b.index; });
      var matches = scored.filter(function (entry) { return entry.score > 0; }).slice(0, limit).map(function (entry) {
        var app = entry.app;
        return {
          id: app.id,
          name: app.name,
          tagline: app.tagline,
          score: entry.score,
          matched_keywords: entry.matched,
          app_store_url: app.app_store_url,
          website_url: app.website_url,
          page_url: app.page_url,
          free_tier: app.pricing.free_tier,
          plans: compactPlans(app),
          safety_boundary: app.safety_boundary
        };
      });
      var result = {
        query: input.need,
        platform_requested: platform,
        platform_note: platform === "Android"
          ? "All four Selfdrive apps are native iPhone apps requiring iOS 16.4 or later. No Android app is available in this portfolio as of " + SNAPSHOT_DATE + "."
          : "All four Selfdrive apps are native iPhone apps requiring iOS 16.4 or later.",
        snapshot_date: SNAPSHOT_DATE,
        matches: matches,
        available_apps: CATALOG.apps.map(function (app) {
          return { id: app.id, name: app.name, tagline: app.tagline, app_store_url: app.app_store_url };
        })
      };
      if (matches.length === 0) {
        result.guidance = "No app matched those words. Try words such as pet medication, period or PMDD, knitting row counter, or idle RPG.";
      }
      return result;
    },

    get_app_pricing: function (input) {
      var includeConsumables = input.include_consumables === true;
      var apps = selectApps(input.app).map(function (app) {
        return pricingView(app, includeConsumables);
      });
      return {
        snapshot_date: SNAPSHOT_DATE,
        currency_note: "Prices are US App Store values checked on " + SNAPSHOT_DATE + "; local prices can differ. The live App Store purchase sheet is the source of truth.",
        apps: apps
      };
    },

    compare_selfdrive_apps: function (input) {
      var fields = (input.fields || ["pricing", "privacy", "offline", "safety"]).slice();
      if (fields.indexOf("all") !== -1) {
        fields = ["pricing", "privacy", "offline", "safety", "support", "guides"];
      }
      var rows = input.apps.map(function (appId) {
        var app = APP_BY_ID[appId];
        var row = {
          id: app.id,
          name: app.name,
          app_store_url: app.app_store_url,
          website_url: app.website_url,
          page_url: app.page_url
        };
        fields.forEach(function (field) {
          if (field === "pricing") {
            row.pricing = pricingView(app, true);
          } else if (field === "privacy") {
            row.privacy = {
              account_requirement: app.account_requirement,
              privacy_architecture: app.privacy_architecture,
              privacy_url: app.privacy_url
            };
          } else if (field === "offline") {
            row.offline = {
              offline_summary: app.offline_summary,
              minimum_os: app.minimum_os,
              android_available: app.android_available
            };
          } else if (field === "safety") {
            row.safety = { safety_boundary: app.safety_boundary };
          } else if (field === "support") {
            row.support = supportContact(app);
          } else if (field === "guides") {
            row.guides = clone(CATALOG.guides[app.id] || []);
          }
        });
        return row;
      });
      return {
        snapshot_date: SNAPSHOT_DATE,
        fields: fields,
        apps: rows
      };
    },

    get_privacy_and_offline_facts: function (input) {
      var apps = selectApps(input.app).map(function (app) {
        return {
          id: app.id,
          name: app.name,
          account_requirement: app.account_requirement,
          privacy_architecture: app.privacy_architecture,
          offline_summary: app.offline_summary,
          safety_boundary: app.safety_boundary,
          privacy_url: app.privacy_url,
          terms_url: app.terms_url,
          minimum_os: app.minimum_os,
          android_available: app.android_available
        };
      });
      return {
        snapshot_date: SNAPSHOT_DATE,
        apps: apps
      };
    },

    get_support_answer: function (input) {
      var question = input.question || "";
      var questionTokens = tokensOf(question).filter(function (token) { return !STOP_WORDS[token]; });
      var matchedFaq = [];
      if (questionTokens.length > 0) {
        var scored = CATALOG.faq.map(function (item, index) {
          var haystack = " " + tokensOf(item.question + " " + item.answer).join(" ") + " ";
          var score = 0;
          questionTokens.forEach(function (token) {
            if (haystack.indexOf(" " + token + " ") !== -1) score += 1;
            if (tokensOf(item.question).indexOf(token) !== -1) score += 2;
          });
          return { item: item, score: score, index: index };
        }).filter(function (entry) { return entry.score > 0; });
        scored.sort(function (a, b) { return b.score - a.score || a.index - b.index; });
        matchedFaq = scored.slice(0, 2).map(function (entry) {
          return { question: entry.item.question, answer: entry.item.answer, score: entry.score };
        });
      }
      var apps = selectApps(input.app);
      var result = {
        snapshot_date: SNAPSHOT_DATE,
        question: question || null,
        matched_faq: matchedFaq,
        support_contacts: apps.map(supportContact),
        refund_url: "https://reportaproblem.apple.com"
      };
      if (question && matchedFaq.length === 0) {
        result.answer = "No FAQ entry matched that question. Use the support link or email for the app below.";
      } else if (matchedFaq.length > 0) {
        result.answer = matchedFaq[0].answer;
      }
      return result;
    },

    list_selfdrive_apps: function (input) {
      var filter = input.category ? normalizeText(input.category).trim() : "";
      var apps = CATALOG.apps.filter(function (app) {
        if (!filter) return true;
        var haystack = normalizeText((app.category || []).join(" ") + " " + app.name + " " + app.tagline);
        return haystack.indexOf(" " + filter + " ") !== -1;
      }).map(function (app) {
        return {
          id: app.id,
          name: app.name,
          tagline: app.tagline,
          app_store_id: app.app_store_id,
          app_store_url: app.app_store_url,
          website_url: app.website_url,
          page_url: app.page_url,
          site_llms_txt: app.site_llms_txt || null,
          bundle_id: app.bundle_id,
          platform: app.platform,
          minimum_os: app.minimum_os,
          category: app.category,
          age_rating: app.age_rating,
          first_released: app.first_released,
          version: app.version,
          version_release_date: app.version_release_date,
          us_ratings: app.us_ratings,
          free_download_usd: app.pricing.us_app_store_download_usd,
          short_description: app.short_description
        };
      });
      var result = {
        snapshot_date: SNAPSHOT_DATE,
        platform_note: "All four Selfdrive apps are native iPhone apps requiring iOS 16.4 or later; none has an Android app as of " + SNAPSHOT_DATE + ".",
        category_filter: input.category || null,
        count: apps.length,
        apps: apps
      };
      if (apps.length === 0) {
        result.note = "No app matched that category. Try Lifestyle, Health, Games, Utilities, or omit category.";
      }
      return result;
    },

    get_page_context: function () {
      var doc = null;
      try {
        doc = root && root.document ? root.document : (typeof document !== "undefined" ? document : null);
      } catch (_err) {
        doc = null;
      }
      var page = { url: "", path: "", title: "" };
      try {
        if (doc) {
          page.title = String(doc.title || "");
          if (doc.location) {
            page.url = String(doc.location.href || "");
            page.path = String(doc.location.pathname || "");
          }
        }
      } catch (_err2) {
        /* ignore inaccessible document fields */
      }
      var activeId = activeRegistration && activeRegistration.activeAppId ? activeRegistration.activeAppId : null;
      var activeApp = null;
      if (activeId && APP_BY_ID[activeId]) {
        activeApp = {
          id: activeId,
          name: APP_BY_ID[activeId].name,
          page_url: APP_BY_ID[activeId].page_url,
          app_store_url: APP_BY_ID[activeId].app_store_url,
          website_url: APP_BY_ID[activeId].website_url
        };
      }
      return {
        snapshot_date: SNAPSHOT_DATE,
        spec: SPEC,
        page: page,
        active_app: activeApp,
        registered_targets: activeRegistration ? activeRegistration.registeredTargets.slice() : [],
        tools: TOOLS.map(function (tool) {
          return { name: tool.name, title: tool.title, category: tool.category };
        })
      };
    }
  };

  function callTool(name, input) {
    if (!Object.prototype.hasOwnProperty.call(handlers, name)) {
      throw new Error("Unknown Selfdrive WebMCP tool: '" + String(name) + "'.");
    }
    var value = input === undefined || input === null ? {} : input;
    if (typeof value !== "object" || Array.isArray(value)) {
      throw new TypeError("Tool input must be an object.");
    }
    validateSchema(TOOL_BY_NAME[name].inputSchema, value, "input");
    return clone(handlers[name](value));
  }

  function listTools() {
    return TOOLS.map(function (tool) {
      return {
        name: tool.name,
        title: tool.title,
        description: tool.description,
        category: tool.category,
        authRequired: tool.authRequired,
        costUsd: tool.costUsd,
        annotations: clone(tool.annotations),
        inputSchema: clone(tool.inputSchema),
        outputSchema: clone(tool.outputSchema)
      };
    });
  }

  function resolveActiveAppId(options) {
    var explicit = options && options.app;
    if (typeof explicit === "string" && APP_BY_ID[explicit]) return explicit;
    try {
      var doc = options && options.document ? options.document : (typeof document !== "undefined" ? document : null);
      if (doc) {
        var meta = doc.querySelector ? doc.querySelector('meta[name="selfdrive-webmcp-app"]') : null;
        var content = meta && meta.getAttribute ? String(meta.getAttribute("content") || "").trim().toLowerCase() : "";
        if (APP_BY_ID[content]) return content;
        var html = doc.documentElement;
        var datasetApp = html && html.dataset ? String(html.dataset.selfdriveApp || "").trim().toLowerCase() : "";
        if (APP_BY_ID[datasetApp]) return datasetApp;
      }
    } catch (_err) {
      /* ignore DOM access issues */
    }
    return null;
  }

  function detectTargets(options) {
    var opts = options || {};
    var targets = [];
    var seen = [];
    function add(label, api, style) {
      if (!api || seen.indexOf(api) !== -1) return;
      seen.push(api);
      targets.push({ label: label, api: api, style: style });
    }
    var win = opts.window || (root && root.window) || root;
    var doc = opts.document || (win && win.document) || (typeof document !== "undefined" ? document : null);
    var nav = opts.navigator || (win && win.navigator) || (typeof navigator !== "undefined" ? navigator : null);
    if (opts.modelContext) {
      if (typeof opts.modelContext.registerTool === "function") add("injected.modelContext", opts.modelContext, "legacyRegister");
      else if (typeof opts.modelContext.provideContext === "function") add("injected.modelContext", opts.modelContext, "provideContext");
    }
    var toolManager = opts.toolManager || (win && win.toolManager);
    if (toolManager && typeof toolManager.registerTool === "function") {
      add("window.toolManager", toolManager, "toolManager");
    }
    if (doc && doc.modelContext) {
      if (typeof doc.modelContext.registerTool === "function") add("document.modelContext", doc.modelContext, "legacyRegister");
      else if (typeof doc.modelContext.provideContext === "function") add("document.modelContext", doc.modelContext, "provideContext");
    }
    if (nav && nav.modelContext) {
      if (typeof nav.modelContext.registerTool === "function") add("navigator.modelContext", nav.modelContext, "legacyRegister");
      else if (typeof nav.modelContext.provideContext === "function") add("navigator.modelContext", nav.modelContext, "provideContext");
    }
    return targets;
  }

  function buildLegacyTool(tool) {
    return {
      name: tool.name,
      title: tool.title,
      description: tool.description,
      inputSchema: clone(tool.inputSchema),
      outputSchema: clone(tool.outputSchema),
      annotations: clone(tool.annotations),
      execute: function (input, _options) {
        return Promise.resolve().then(function () { return callTool(tool.name, input); });
      }
    };
  }

  function buildToolManagerTool(tool) {
    return {
      name: tool.name,
      naturalLanguageProperties: {
        title: tool.title,
        description: tool.description,
        inputSchema: clone(tool.inputSchema),
        outputSchema: clone(tool.outputSchema),
        annotations: clone(tool.annotations)
      },
      execute: function (input, _options) {
        return Promise.resolve().then(function () { return callTool(tool.name, input); });
      }
    };
  }

  function registerSelfdriveWebMCP(options) {
    var opts = options || {};
    var activeAppId = resolveActiveAppId(opts);
    var targets = detectTargets(opts);
    var controller = typeof AbortController === "function" ? new AbortController() : null;
    var registeredTargets = [];
    var registeredNames = [];
    var errors = [];
    var promises = [];

    targets.forEach(function (entry) {
      var api = entry.api;
      if (entry.style === "provideContext") {
        try {
          var providedTools = TOOLS.map(buildLegacyTool);
          var provided = api.provideContext({ tools: providedTools });
          if (provided && typeof provided.then === "function") {
            promises.push(provided.catch(function (err) {
              errors.push({ target: entry.label, tool: "*", message: String(err && err.message ? err.message : err) });
            }));
          }
          registeredTargets.push(entry.label + ":provideContext");
          TOOLS.forEach(function (tool) {
            if (registeredNames.indexOf(tool.name) === -1) registeredNames.push(tool.name);
          });
        } catch (err) {
          errors.push({ target: entry.label, tool: "*", message: String(err && err.message ? err.message : err) });
        }
        return;
      }
      var count = 0;
      TOOLS.forEach(function (tool) {
        var definition = entry.style === "toolManager" ? buildToolManagerTool(tool) : buildLegacyTool(tool);
        var registerOptions = controller ? { signal: controller.signal } : undefined;
        if (entry.style === "toolManager" && registerOptions) registerOptions.exposedTo = [];
        try {
          var registration = registerOptions ? api.registerTool(definition, registerOptions) : api.registerTool(definition);
          if (registration && typeof registration.then === "function") {
            promises.push(registration.catch(function (err) {
              errors.push({ target: entry.label, tool: tool.name, message: String(err && err.message ? err.message : err) });
            }));
          }
          count += 1;
          if (registeredNames.indexOf(tool.name) === -1) registeredNames.push(tool.name);
        } catch (err2) {
          errors.push({ target: entry.label, tool: tool.name, message: String(err2 && err2.message ? err2.message : err2) });
        }
      });
      if (count > 0) registeredTargets.push(entry.label);
    });

    if (promises.length > 0) {
      var settled = Promise.allSettled(promises);
      targets.forEach(function (entry) {
        if (typeof entry.api.waitForToolsUntil === "function") {
          try {
            entry.api.waitForToolsUntil(settled);
          } catch (_err) {
            /* waitForToolsUntil is an optional readiness hint */
          }
        }
      });
    }

    var handle = {
      version: VERSION,
      spec: SPEC,
      snapshotDate: SNAPSHOT_DATE,
      activeAppId: activeAppId,
      registered: registeredTargets.length > 0,
      registeredTargets: registeredTargets,
      registeredTools: registeredNames,
      errors: errors,
      ready: Promise.allSettled(promises),
      listTools: function () { return clone(listTools()); },
      callTool: function (name, input) {
        return Promise.resolve().then(function () { return callTool(name, input); });
      },
      unregister: function () {
        if (controller && !controller.signal.aborted) controller.abort();
        targets.forEach(function (entry) {
          if (typeof entry.api.unregisterTool === "function") {
            TOOLS.forEach(function (tool) {
              try {
                entry.api.unregisterTool(tool.name);
              } catch (_err) {
                /* ignore already-unregistered tools */
              }
            });
          }
        });
      }
    };
    activeRegistration = {
      activeAppId: activeAppId,
      registeredTargets: registeredTargets
    };
    return handle;
  }

  var api = {
    version: VERSION,
    spec: SPEC,
    snapshotDate: SNAPSHOT_DATE,
    tools: clone(TOOLS),
    catalog: clone(CATALOG),
    listTools: listTools,
    callTool: callTool,
    validateInput: function (name, input) {
      if (!Object.prototype.hasOwnProperty.call(handlers, name)) {
        throw new Error("Unknown Selfdrive WebMCP tool: '" + String(name) + "'.");
      }
      validateSchema(TOOL_BY_NAME[name].inputSchema, input, "input");
      return true;
    },
    registerSelfdriveWebMCP: registerSelfdriveWebMCP,
    handle: null
  };

  // Auto-register in browser pages unless explicitly disabled for manual control.
  var hasDocument = false;
  try {
    hasDocument = Boolean(root && (root.document || (root.window && root.window.document)));
  } catch (_err3) {
    hasDocument = false;
  }
  if (hasDocument && !root.__SELFDRIVE_WEBMCP_NO_AUTO__) {
    try {
      var autoHandle = registerSelfdriveWebMCP({ window: root.window || root, document: (root.window && root.window.document) || root.document });
      api.handle = autoHandle;
      root.__selfdriveWebMCP = autoHandle;
    } catch (err4) {
      api.handle = null;
      api.autoRegisterError = String(err4 && err4.message ? err4.message : err4);
    }
  }

  return api;
});
