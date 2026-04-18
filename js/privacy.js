/* privacy.js — Toggle interactions, FAQ animation, data control buttons */

document.addEventListener('DOMContentLoaded', function () {

  // ── Toggle Switches ──────────────────────────────────
  document.querySelectorAll('.toggle-switch input[type="checkbox"]').forEach(toggle => {
    toggle.addEventListener('change', function () {
      const label = this.closest('.data-control-card').querySelector('.data-ctrl-title').textContent;
      this.setAttribute('aria-checked', this.checked);

      const parentCard = this.closest('.data-control-card');
      if (this.checked) {
        parentCard.style.opacity = '1';
      } else {
        parentCard.style.opacity = '0.72';
      }
    });
  });

  // ── Data Control Buttons ─────────────────────────────
  const dangerBtns = document.querySelectorAll('[id^="delete-"]');
  dangerBtns.forEach(btn => {
    btn.addEventListener('click', function () {
      const isFinal = this.id === 'delete-account-final-btn';
      const msg = isFinal
        ? 'This would permanently delete your VitaCare account and all associated data from your device. In the real app, this is irreversible. Continue?'
        : 'In the real app, this would delete the selected data type from your device.';
      if (confirm(msg)) {
        this.textContent = '✓ Queued';
        setTimeout(() => { this.textContent = this.dataset.originalText || 'Delete'; }, 2000);
      }
    });
  });

  const exportBtns = document.querySelectorAll('[id^="export-"]');
  exportBtns.forEach(btn => {
    btn.addEventListener('click', function () {
      const original = this.textContent;
      this.textContent = 'Exporting...';
      setTimeout(() => {
        this.textContent = '✓ Exported';
        setTimeout(() => { this.textContent = original; }, 2000);
      }, 1200);
    });
  });

  // ── Fed Diagram Hover Interactions ─────────────────
  document.querySelectorAll('.fed-device').forEach(device => {
    device.addEventListener('mouseenter', () => {
      device.style.borderColor = 'var(--color-primary)';
    });
    device.addEventListener('mouseleave', () => {
      device.style.borderColor = '';
    });
  });

  // ── Animate compliance badges on scroll ────────────
  const badges = document.querySelectorAll('.compliance-badge');
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry, i) => {
        if (entry.isIntersecting) {
          entry.target.style.transitionDelay = (i * 80) + 'ms';
          entry.target.classList.add('animate-fadeInUp');
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.2 });
    badges.forEach(b => io.observe(b));
  }

  // ── Animate fed-steps on scroll ───────────────────
  const steps = document.querySelectorAll('.fed-step');
  if ('IntersectionObserver' in window) {
    const stepIO = new IntersectionObserver((entries) => {
      entries.forEach((entry, i) => {
        if (entry.isIntersecting) {
          entry.target.style.transitionDelay = (i * 100) + 'ms';
          entry.target.classList.add('animate-fadeInUp');
          stepIO.unobserve(entry.target);
        }
      });
    }, { threshold: 0.1 });
    steps.forEach(s => stepIO.observe(s));
  }

});
