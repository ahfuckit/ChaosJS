/**
* @Copyright Chris Singendonk 2025 All rights reserved
*/
// PoC: In-page interaction observability lab for Chromium
// Usage (content script / injected): InteractionLab.init();

const InteractionLab = (function () {
  'use strict';

  // ---------- Config / State ----------

  const CONFIG = {
    // How long after an input we still associate events (ms)
    interactionWindowMs: 4000,
    // Keep only last N interactions in memory
    maxStoredInteractions: 50,
    // Which DOM events should start an interaction session
    primaryEvents: ['click', 'pointerup', 'keydown', 'submit']
  };

  const state = {
    initialized: false,
    listenersAttached: false,
    interactions: [],          // Array of sessions (oldest→newest)
    sessionsById: Object.create(null),
    observers: Object.create(null),
    // Tiny cache for perf → session matching
    lastSessionId: null
  };

  // ---------- Small utilities ----------

  function now() {
    if (typeof performance !== 'undefined' && performance.now) {
      return performance.now();
    }
    return Date.now();
  }

  function randId() {
    if (typeof crypto !== 'undefined' && crypto.randomUUID) {
      return crypto.randomUUID();
    }
    return (
      'int_' +
      Date.now().toString(36) +
      '_' +
      Math.random().toString(36).slice(2)
    );
  }

  function summarizeTarget(el) {
    if (!el || el.nodeType !== 1) {
      return { tag: 'UNKNOWN', id: '', className: '', selector: '' };
    }
    const tag = el.tagName;
    const id = el.id || '';
    const className =
      typeof el.className === 'string' ? el.className : String(el.className || '');
    return {
      tag,
      id,
      className,
      selector: buildSelector(el)
    };
  }

  function buildSelector(el, maxDepth = 4) {
    const parts = [];
    let depth = 0;
    while (el && el.nodeType === 1 && depth < maxDepth) {
      let part = el.tagName.toLowerCase();
      if (el.id) {
        part += '#' + el.id;
        parts.unshift(part);
        break;
      }
      if (el.classList && el.classList.length) {
        part += '.' + Array.from(el.classList).slice(0, 2).join('.');
      }
      parts.unshift(part);
      el = el.parentElement;
      depth++;
    }
    return parts.join(' > ');
  }

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  function logDebug() {
    if (!console || !console.debug) return;
    console.debug.apply(console, arguments);
  }

  // Find a session to attach a perf/observer entry to, based on timestamp.
  function findSessionForTime(ts) {
    if (!state.interactions.length) return null;

    // Fast path: lastSessionId
    if (state.lastSessionId) {
      const s = state.sessionsById[state.lastSessionId];
      if (s && ts >= s.startTime && ts <= s.startTime + CONFIG.interactionWindowMs) {
        return s;
      }
    }

    let best = null;
    let bestDelta = Infinity;

    for (const s of state.interactions) {
      const start = s.startTime;
      const end = start + CONFIG.interactionWindowMs;
      if (ts < start || ts > end) continue;

      const delta = Math.abs(ts - start);
      if (delta < bestDelta) {
        bestDelta = delta;
        best = s;
      }
    }

    if (best) state.lastSessionId = best.id;
    return best;
  }

  // ---------- Interaction sessions ----------

  function startInteractionFromEvent(ev) {
    const time = now();
    const id = randId();
    const targetInfo = summarizeTarget(ev.target);

    const session = {
      id,
      startTime: time,
      endTime: null,
      domEvent: {
        type: ev.type,
        key: ev.type.startsWith('key') ? ev.key : undefined,
        button: ev.button,
        pointerType: ev.pointerType,
        target: targetInfo,
        modifiers: {
          alt: !!ev.altKey,
          ctrl: !!ev.ctrlKey,
          meta: !!ev.metaKey,
          shift: !!ev.shiftKey
        }
      },
      scrollY: typeof window !== 'undefined' ? window.scrollY : 0,
      viewport: typeof window !== 'undefined'
        ? { width: window.innerWidth, height: window.innerHeight }
        : { width: 0, height: 0 },
      visibility: null,    // filled by IntersectionObserver if we get it
      perf: {
        eventTimings: [],
        longAnimationFrames: [],
        longTasks: [],
        layoutShifts: [],
        lcpEntries: []
      },
      reports: [],
      metrics: {
        inpLike: 0,
        maxLoafMs: 0,
        totalCls: 0
      },
      timeoutHandle: null
    };

    state.sessionsById[id] = session;
    state.interactions.push(session);
    if (state.interactions.length > CONFIG.maxStoredInteractions) {
      const old = state.interactions.shift();
      if (old) delete state.sessionsById[old.id];
    }
    state.lastSessionId = id;

    console.groupCollapsed(
      `%c[InteractionStart]%c ${ev.type} on ${targetInfo.selector}`,
      'color:#4caf50;font-weight:bold;',
      'color:inherit;'
    );
    console.log('Session', session);
    console.groupEnd();

    // Observe this specific target for visibility/size changes
    if (state.observers.intersection && ev.target && ev.target.nodeType === 1) {
      try {
        state.observers.intersection.observe(ev.target);
      } catch (_) {}
    }
    if (state.observers.resize && ev.target && ev.target.nodeType === 1) {
      try {
        state.observers.resize.observe(ev.target);
      } catch (_) {}
    }

    // Schedule close & summary
    session.timeoutHandle = setTimeout(function () {
      closeInteraction(id);
    }, CONFIG.interactionWindowMs);

    return session;
  }

  function closeInteraction(id) {
    const session = state.sessionsById[id];
    if (!session || session.endTime !== null) return;

    session.endTime = now();
    const dur = session.endTime - session.startTime;

    const metrics = session.metrics;
    const inp = Math.round(metrics.inpLike || 0);
    const loaf = Math.round(metrics.maxLoafMs || 0);
    const cls = metrics.totalCls || 0;
    const lcpCount = session.perf.lcpEntries.length;

    console.groupCollapsed(
      `%c[InteractionSummary]%c ${session.domEvent.type} on ${session.domEvent.target.selector}  ` +
      `→ INP≈${inp}ms, LoAF max ${loaf}ms, CLS ${cls.toFixed(3)}, LCPs ${lcpCount}`,
      'color:#2196f3;font-weight:bold;',
      'color:inherit;'
    );
    console.log('Full session', session);
    console.groupEnd();
  }

  // ---------- DOM interaction listeners ----------

  const domHandlers = [];

  function setupDomListeners() {
    if (state.listenersAttached) return;
    if (typeof document === 'undefined') return;

    CONFIG.primaryEvents.forEach(function (type) {
      const handler = function (ev) {
        try {
          startInteractionFromEvent(ev);
        } catch (e) {
          console.error('[InteractionLab] Error in interaction handler', e);
        }
      };
      document.addEventListener(type, handler, true);
      domHandlers.push({ type, handler });
    });

    state.listenersAttached = true;
    logDebug('[InteractionLab] DOM interaction listeners attached');
  }

  function removeDomListeners() {
    if (!state.listenersAttached || typeof document === 'undefined') return;
    domHandlers.forEach(function (h) {
      document.removeEventListener(h.type, h.handler, true);
    });
    domHandlers.length = 0;
    state.listenersAttached = false;
  }

  // ---------- ObserverHub: PerformanceObserver ----------

  function setupPerformanceObservers() {
    if (typeof PerformanceObserver === 'undefined') {
      logDebug('[InteractionLab] PerformanceObserver not available');
      return;
    }

    const supported = PerformanceObserver.supportedEntryTypes || [];

    function observeType(type, cb) {
      if (!supported.includes(type)) {
        logDebug('[InteractionLab] Entry type not supported:', type);
        return null;
      }
      try {
        const po = new PerformanceObserver(function (list) {
          list.getEntries().forEach(cb);
        });
        po.observe({ type: type, buffered: true });
        return po;
      } catch (e) {
        console.warn('[InteractionLab] Failed to observe', type, e);
        return null;
      }
    }

    // Event Timing (INP-ish)
    state.observers.eventTiming = observeType('event', function (entry) {
      // entry: PerformanceEventTiming
      console.debug('[InteractionLab][EventTiming]', entry.name, entry);
      const session = findSessionForTime(entry.startTime);
      if (!session) return;

      session.perf.eventTimings.push(entry);
      // Use max duration as rough INP-like metric for that interaction
      const d = entry.duration || 0;
      session.metrics.inpLike = Math.max(session.metrics.inpLike || 0, d);
    });

    // Long Animation Frame
    state.observers.longAnimationFrame = observeType(
      'long-animation-frame',
      function (entry) {
        console.debug('[InteractionLab][LoAF]', entry);
        const session = findSessionForTime(entry.startTime);
        if (session) {
          session.perf.longAnimationFrames.push(entry);
          const d = entry.duration || 0;
          session.metrics.maxLoafMs = Math.max(session.metrics.maxLoafMs || 0, d);
        }
      }
    );

    // Long Tasks
    state.observers.longtask = observeType('longtask', function (entry) {
      console.debug('[InteractionLab][LongTask]', entry);
      const session = findSessionForTime(entry.startTime);
      if (session) {
        session.perf.longTasks.push(entry);
      }
    });

    // Layout shift (CLS)
    state.observers.layoutShift = observeType('layout-shift', function (entry) {
      // entry: LayoutShift
      if (entry && !entry.hadRecentInput) {
        console.debug('[InteractionLab][LayoutShift]', entry);
        const session = findSessionForTime(entry.startTime);
        if (session) {
          session.perf.layoutShifts.push(entry);
          session.metrics.totalCls =
            (session.metrics.totalCls || 0) + (entry.value || 0);
        }
      }
    });

    // LCP
    state.observers.lcp = observeType(
      'largest-contentful-paint',
      function (entry) {
        console.debug('[InteractionLab][LCP]', entry);
        const session = findSessionForTime(entry.startTime);
        if (session) {
          session.perf.lcpEntries.push(entry);
        }
      }
    );
  }

  // ---------- ObserverHub: ReportingObserver ----------

  function setupReportingObserver() {
    if (typeof ReportingObserver === 'undefined') {
      logDebug('[InteractionLab] ReportingObserver not available');
      return;
    }

    try {
      const ro = new ReportingObserver(
        function (reports, observer) {
          reports.forEach(function (report) {
            const ts = now();
            console.warn(
              '[InteractionLab][ReportingObserver]',
              report.type,
              report.body
            );

            const session = findSessionForTime(ts);
            if (session) {
              session.reports.push(report);
            }
          });
        },
        { types: ['deprecation', 'intervention'], buffered: true }
      );
      ro.observe();
      state.observers.reporting = ro;
    } catch (e) {
      console.warn('[InteractionLab] Failed to create ReportingObserver', e);
    }
  }

  // ---------- Intersection / Resize / Mutation ----------

  function setupDomObservers() {
    // Intersection: track visibility state of elements we care about (targets)
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          // attach last-known visibility to any session targeting this node
          state.interactions.forEach(function (session) {
            if (session.domEvent && session.domEvent.target) {
              const t = session.domEvent.target;
              // naive check: same element reference
              if (entry.target === session._targetNode) {
                session.visibility = {
                  isIntersecting: entry.isIntersecting,
                  ratio: entry.intersectionRatio
                };
              }
            }
          });
          console.debug('[InteractionLab][Intersection]', entry);
        });
      });
      state.observers.intersection = io;
    }

    // Resize: log when clicked elements or body change size
    if ('ResizeObserver' in window) {
      const ro = new ResizeObserver(function (entries) {
        entries.forEach(function (entry) {
          console.debug(
            '[InteractionLab][Resize]',
            entry.target,
            entry.contentRect
          );
        });
      });
      state.observers.resize = ro;
      try {
        ro.observe(document.body);
      } catch (_) {}
    }

    // Mutation: coarse DOM change logging (throttled a bit)
    if ('MutationObserver' in window) {
      let pendingCount = 0;
      let throttleTimer = null;

      const mo = new MutationObserver(function (mutations) {
        pendingCount += mutations.length;
        if (throttleTimer) return;
        throttleTimer = setTimeout(function () {
          const count = pendingCount;
          pendingCount = 0;
          throttleTimer = null;
          console.debug(
            '[InteractionLab][Mutation] batch of',
            count,
            'mutations'
          );
        }, 250);
      });

      try {
        mo.observe(document.documentElement || document, {
          childList: true,
          subtree: true,
          attributes: true,
          characterData: false
        });
        state.observers.mutation = mo;
      } catch (e) {
        console.warn('[InteractionLab] Failed to attach MutationObserver', e);
      }
    }
  }

  // ---------- Public API ----------

  function init() {
    if (state.initialized) return;

    if (typeof window === 'undefined' || typeof document === 'undefined') {
      console.warn(
        '[InteractionLab] Not running in a window+document context; init skipped'
      );
      return;
    }

    setupDomListeners();
    setupPerformanceObservers();
    setupReportingObserver();
    setupDomObservers();

    state.initialized = true;
    console.log('[InteractionLab] Initialized');
  }

  function stop() {
    removeDomListeners();

    // Disconnect all observers
    Object.keys(state.observers).forEach(function (key) {
      const obs = state.observers[key];
      if (!obs) return;
      try {
        if (typeof obs.disconnect === 'function') obs.disconnect();
        if (typeof obs.takeRecords === 'function') obs.takeRecords();
      } catch (_) {}
      state.observers[key] = null;
    });

    state.initialized = false;
    console.log('[InteractionLab] Stopped');
  }

  function getState() {
    // shallow clone; sessions are kept by reference
    return {
      initialized: state.initialized,
      interactions: state.interactions.slice(),
      observers: Object.keys(state.observers)
        .filter(function (k) { return !!state.observers[k]; })
    };
  }

init();

  return {
    init,
    stop,
    getState
  };
})();
