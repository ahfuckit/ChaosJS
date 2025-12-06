// ═══════════════════════════════════════════════════════════════════════════
// CHAOS MODE - Content Script: Where the Mayhem Happens™
// ═══════════════════════════════════════════════════════════════════════════

const CHAOS_LEVELS = {
  MILD: 1,
  SPICY: 2,
  NUCLEAR: 3,
  TRANSCENDENT: 4
};

class ChaosEngine {
  constructor() {
    this.chaosLevel = CHAOS_LEVELS.SPICY;
    this.initialized = false;
    this.mutationObserver = null;
    this.textNodeWalker = null;
  }

  async init() {
    if (this.initialized) return;
    
    localStorage.getItem(['chaosLevel', 'enabledEffects'], (data) => {
      this.chaosLevel = data.chaosLevel || CHAOS_LEVELS.SPICY;
    });

    this.initialized = true;
    this.deployMayhem();
  }

  deployMayhem() {
    // Random effect every time to keep things unpredictable
    const effects = [
      () => this.scrambleText(),
      () => this.rotateElements(),
      () => this.rainbowify(),
      () => this.makeEverythingWiggle(),
      () => this.invertedMirrorDimensions(),
      () => this.psychedelicFlashes(),
      () => this.makeWordsFloat(),
      () => this.createPhantomClicks(),
      () => this.whisperToTheDOM(),
      () => this.timeWarp(),
      () => this.seussify(),
      () => this.vowelRoulette(),
      () => this.zalgoificate(),
      () => this.expandAllText(),
      () => this.mirrorHorizontally()
    ];

    // Apply multiple effects simultaneously for maximum chaos
    const numEffects = Math.floor(Math.random() * this.chaosLevel) + 1;
    const selectedEffects = effects.sort(() => Math.random() - 0.5).slice(0, numEffects);
    
    selectedEffects.forEach(effect => {
      try {
        effect();
      } catch (e) {
        console.log('Chaos averted by browser security');
      }
    });

    // Set up continuous chaos
    setInterval(() => this.deployMayhem(), 7777 + Math.random() * 3000);
  }

  scrambleText() {
    const walker = document.createTreeWalker(
      document.body,
      NodeFilter.SHOW_TEXT,
      null,
      false
    );

    let node;
    while (node = walker.nextNode()) {
      if (node.nodeValue.trim().length > 0 && !this.isCodeElement(node.parentElement)) {
        const text = node.nodeValue;
        const scrambled = this.scrambleString(text);
        node.nodeValue = scrambled;
      }
    }
  }

  scrambleString(str) {
    return str.split('').map(char => {
      if (Math.random() > 0.7 && /[a-zA-Z]/.test(char)) {
        return char.toUpperCase() === char ? char.toLowerCase() : char.toUpperCase();
      }
      return char;
    }).join('');
  }

  rotateElements() {
    document.querySelectorAll('*').forEach(el => {
      const rotation = (Math.random() - 0.5) * (this.chaosLevel * 5);
      el.style.transform = (el.style.transform || '') + ` rotate(${rotation}deg)`;
    });
  }

  rainbowify() {
    const colors = ['#FF0000', '#FF7F00', '#FFFF00', '#00FF00', '#0000FF', '#4B0082', '#9400D3'];
    let colorIndex = 0;

    document.querySelectorAll('*').forEach(el => {
      if (Math.random() > 0.8) {
        el.style.color = colors[colorIndex % colors.length];
        el.style.textShadow = `0 0 10px ${colors[colorIndex % colors.length]}`;
        colorIndex++;
      }
    });
  }

  makeEverythingWiggle() {
    const style = document.createElement('style');
    style.textContent = `
      @keyframes chaos-wiggle {
        0%, 100% { transform: translateX(0px) rotate(0deg); }
        25% { transform: translateX(${Math.random() * 10 - 5}px) rotate(${Math.random() * 2 - 1}deg); }
        50% { transform: translateX(${Math.random() * 10 - 5}px) rotate(${Math.random() * 2 - 1}deg); }
        75% { transform: translateX(${Math.random() * 10 - 5}px) rotate(${Math.random() * 2 - 1}deg); }
      }
      * { animation: chaos-wiggle ${1 + Math.random() * 2}s infinite !important; }
    `;
    document.head.appendChild(style);
  }

  invertedMirrorDimensions() {
    document.body.style.filter = 'scaleX(-1) hueRotate(180deg)';
  }

  psychedelicFlashes() {
    setInterval(() => {
      document.body.style.background = this.randomColor();
      document.body.style.filter = `hue-rotate(${Math.random() * 360}deg)`;
    }, 333);
  }

  makeWordsFloat() {
    const walker = document.createTreeWalker(
      document.body,
      NodeFilter.SHOW_TEXT,
      null,
      false
    );

    let node;
    while (node = walker.nextNode()) {
      if (node.nodeValue.trim().length > 0) {
        const span = document.createElement('span');
        span.style.display = 'inline-block';
        span.style.animation = `float ${2 + Math.random() * 2}s ease-in-out infinite`;
        span.textContent = node.nodeValue;
        node.parentNode.replaceChild(span, node);
      }
    }

    const style = document.createElement('style');
    style.textContent = `
      @keyframes float {
        0%, 100% { transform: translateY(0px); }
        50% { transform: translateY(${-10 - Math.random() * 20}px); }
      }
    `;
    document.head.appendChild(style);
  }

  createPhantomClicks() {
    document.addEventListener('click', (e) => {
      const phantom = document.createElement('div');
      phantom.style.position = 'fixed';
      phantom.style.left = (e.clientX + (Math.random() - 0.5) * 100) + 'px';
      phantom.style.top = (e.clientY + (Math.random() - 0.5) * 100) + 'px';
      phantom.style.width = '50px';
      phantom.style.height = '50px';
      phantom.style.background = this.randomColor();
      phantom.style.borderRadius = '50%';
      phantom.style.pointerEvents = 'none';
      phantom.style.opacity = '0.7';
      phantom.style.zIndex = '999999';
      phantom.style.boxShadow = `0 0 20px ${this.randomColor()}`;
      
      document.body.appendChild(phantom);
      
      setTimeout(() => phantom.remove(), 1000);
    });
  }

  whisperToTheDOM() {
    const whispers = [
      '✨', '🌀', '⚡', '🔮', '💫', '🎭', '🎪', '🎨',
      '∞', '§', '¶', '†', '‡', 'ψ', 'Ω', '∆'
    ];

    document.querySelectorAll('p, span, div, h1, h2, h3').forEach(el => {
      if (Math.random() > 0.9 && el.textContent.length > 0) {
        el.textContent += ' ' + whispers[Math.floor(Math.random() * whispers.length)];
      }
    });
  }

  timeWarp() {
    const originalTime = Date.now;
    let offset = Math.random() * 10000;
    Date.now = () => originalTime() + offset;
    document.documentElement.style.filter = 'blur(2px)';
  }

  seussify() {
    const suffixes = ['-a-lot', '-o-matic', '-inator', '-tron', '-zilla'];
    const walker = document.createTreeWalker(
      document.body,
      NodeFilter.SHOW_TEXT,
      null,
      false
    );

    let node;
    while (node = walker.nextNode()) {
      if (node.nodeValue.length > 4 && Math.random() > 0.85) {
        const word = node.nodeValue;
        const suffix = suffixes[Math.floor(Math.random() * suffixes.length)];
        node.nodeValue = word + suffix;
      }
    }
  }

  vowelRoulette() {
    const vowels = 'aeiouAEIOU';
    const replacements = ['@', '#', '$', '%', '&', '*', '!', '?'];
    
    const walker = document.createTreeWalker(
      document.body,
      NodeFilter.SHOW_TEXT,
      null,
      false
    );

    let node;
    while (node = walker.nextNode()) {
      if (node.nodeValue.length > 0 && !this.isCodeElement(node.parentElement)) {
        let text = node.nodeValue;
        text = text.split('').map(char => {
          if (vowels.includes(char) && Math.random() > 0.7) {
            return replacements[Math.floor(Math.random() * replacements.length)];
          }
          return char;
        }).join('');
        node.nodeValue = text;
      }
    }
  }

  zalgoificate() {
    const combining = [
      '\u0300', '\u0301', '\u0302', '\u0303', '\u0304', '\u0305', '\u0306',
      '\u0307', '\u0308', '\u0309', '\u030a', '\u030b', '\u030c'
    ];

    const walker = document.createTreeWalker(
      document.body,
      NodeFilter.SHOW_TEXT,
      null,
      false
    );

    let node;
    while (node = walker.nextNode()) {
      if (Math.random() > 0.85) {
        const text = node.nodeValue;
        const zalgo = text.split('').map(char => {
          if (Math.random() > 0.7) {
            const diacritics = combining.sort(() => Math.random() - 0.5).slice(0, Math.floor(Math.random() * 3) + 1);
            return char + diacritics.join('');
          }
          return char;
        }).join('');
        node.nodeValue = zalgo;
      }
    }
  }

  expandAllText() {
    const walker = document.createTreeWalker(
      document.body,
      NodeFilter.SHOW_TEXT,
      null,
      false
    );

    let node;
    while (node = walker.nextNode()) {
      if (Math.random() > 0.9 && node.nodeValue.length > 0) {
        node.nodeValue = node.nodeValue.split('').join(' ');
      }
    }
  }

  mirrorHorizontally() {
    document.body.style.transform = 'scaleX(-1)';
    document.querySelectorAll('input, textarea').forEach(el => {
      el.style.transform = 'scaleX(-1)';
    });
  }

  randomColor() {
    return `hsl(${Math.random() * 360}, 100%, 50%)`;
  }

  isCodeElement(el) {
    return el.tagName === 'CODE' || el.tagName === 'PRE' || el.className.includes('code');
  }
}

// Initialize on document load
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => {
    const chaos = new ChaosEngine();
    chaos.init();
  });
} else {
  const chaos = new ChaosEngine();
  chaos.init();
}
