(() => {
  'use strict';
  const stage = document.querySelector('body > .stage');
  const phone = stage && stage.querySelector(':scope > .phone');
  let fitPreview = () => {};
  if (phone) {
    const viewport = document.createElement('div');
    viewport.className = 'prototype-viewport';
    phone.before(viewport);
    viewport.append(phone);
    function fitPhone() {
      if (window.innerWidth <= 440) {
        phone.style.removeProperty('left');
        phone.style.removeProperty('top');
        viewport.style.removeProperty('--prototype-scale');
        viewport.style.removeProperty('width');
        viewport.style.removeProperty('height');
        return;
      }
      const style = getComputedStyle(stage);
      // Reserve equal space on either side so the frame stays at the window's center.
      const panel = document.querySelector('.dev-toggle');
      const panelStyle = panel && getComputedStyle(panel);
      const sideSpace = panel ? panel.offsetWidth + parseFloat(panelStyle.right) + 16 : 16;
      const availableWidth = stage.clientWidth - sideSpace * 2;
      const availableHeight = stage.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom);
      const scale = Math.max(0.1, Math.min(1, availableWidth / 428, availableHeight / 900));
      viewport.style.setProperty('--prototype-scale', scale);
      viewport.style.width = `${428 * scale}px`;
      viewport.style.height = `${900 * scale}px`;
      phone.style.left = `${13 * scale}px`;
      phone.style.top = `${13 * scale}px`;
    }
    fitPhone();
    fitPreview = fitPhone;
    window.addEventListener('resize', fitPhone);
  }

  // Settings rows use the same action for pointer and keyboard users.
  const refer = document.querySelector('[data-settings-item="refer"]');
  refer?.addEventListener('keydown', event => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      refer.click();
    }
  });

  for (const row of document.querySelectorAll('.cs-guides, .cs-more__row')) {
    row.tabIndex = 0;
    row.setAttribute('role', 'group');
    row.setAttribute('aria-label', row.classList.contains('cs-guides') ? 'Video guides, scroll horizontally' : 'Funding opportunities, scroll horizontally');
    const scale = () => row.getBoundingClientRect().width / row.offsetWidth || 1;
    row.addEventListener('wheel', event => {
      if (event.ctrlKey || row.scrollWidth <= row.clientWidth + 1) return;
      const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? row.clientWidth : 1;
      const delta = (Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY) * unit / scale();
      const max = row.scrollWidth - row.clientWidth;
      if ((delta > 0 && row.scrollLeft < max - 1) || (delta < 0 && row.scrollLeft > 1)) {
        event.preventDefault();
        row.scrollLeft += delta;
      }
    }, { passive: false });
    row.addEventListener('keydown', event => {
      if (event.target !== row) return;
      const max = row.scrollWidth - row.clientWidth;
      const targets = { ArrowRight: row.scrollLeft + row.clientWidth * .8, ArrowLeft: row.scrollLeft - row.clientWidth * .8, Home: 0, End: max };
      if (event.key in targets) {
        event.preventDefault();
        row.scrollLeft = Math.max(0, Math.min(max, targets[event.key]));
      }
    });
    let drag = null;
    let suppressClick = false;
    row.addEventListener('pointerdown', event => {
      if (event.pointerType !== 'mouse' || event.button !== 0) return;
      suppressClick = false;
      drag = { x: event.clientX, y: event.clientY, left: row.scrollLeft, id: event.pointerId, moved: false };
    });
    row.addEventListener('pointermove', event => {
      if (!drag || event.pointerId !== drag.id) return;
      const dx = event.clientX - drag.x;
      const dy = event.clientY - drag.y;
      if (!drag.moved && Math.abs(dx) > 5 && Math.abs(dx) > Math.abs(dy)) {
        drag.moved = true;
        row.setPointerCapture(drag.id);
        row.classList.add('is-dragging');
      }
      if (drag.moved) {
        event.preventDefault();
        row.scrollLeft = drag.left - dx / scale();
      }
    });
    function finish(event) {
      if (!drag || event.pointerId !== drag.id) return;
      suppressClick = drag.moved;
      if (row.hasPointerCapture(drag.id)) row.releasePointerCapture(drag.id);
      row.classList.remove('is-dragging');
      drag = null;
      if (suppressClick) setTimeout(() => { suppressClick = false; }, 0);
    }
    row.addEventListener('pointerup', finish);
    row.addEventListener('pointercancel', finish);
    window.addEventListener('pointerup', finish);
    window.addEventListener('pointercancel', finish);
    row.addEventListener('lostpointercapture', () => { drag = null; row.classList.remove('is-dragging'); });
    row.addEventListener('click', event => {
      if (suppressClick) { event.preventDefault(); event.stopImmediatePropagation(); suppressClick = false; }
    }, true);
    row.addEventListener('dragstart', event => event.preventDefault());
  }

  async function revealPrototype() {
    const loader = document.getElementById('prototypeLoader');
    if (!loader) return;
    const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
    if (document.readyState === 'loading') {
      await new Promise(resolve => document.addEventListener('DOMContentLoaded', resolve, { once: true }));
    }
    // Readiness is bounded so a slow external font or avatar cannot trap the user.
    const firstScreenImages = [...phone.querySelectorAll('img')].filter(image => {
      const rect = image.getBoundingClientRect();
      const frame = phone.getBoundingClientRect();
      return rect.width > 0 && rect.height > 0 && rect.bottom > frame.top && rect.top < frame.bottom;
    });
    await Promise.all([
      Promise.race([document.fonts.ready, pause(2000)]),
      Promise.race([Promise.all(firstScreenImages.map(image => image.decode().catch(() => {}))), pause(1800)])
    ]);
    fitPreview();
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    await pause(Math.max(0, 1100 - (performance.now() - window.prototypeBootStartedAt)));
    document.documentElement.classList.remove('prototype-loading');
    loader.classList.add('is-leaving');
    const removeLoader = () => loader.remove();
    loader.addEventListener('transitionend', removeLoader, { once: true });
    setTimeout(removeLoader, 250);
  }
  revealPrototype().catch(error => {
    console.error('Simulator startup failed', error);
    const caption = document.querySelector('.prototype-loader__caption');
    if (caption) caption.textContent = 'The simulator could not load. Please refresh to try again.';
  });
})();
