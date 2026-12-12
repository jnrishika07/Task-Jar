// Confetti when a task is completed
const note = document.querySelector('.flash');
if (note && note.textContent.includes('marble')) {
  const colours = ['#6c3cf0', '#ff4f9a', '#ffd23f', '#0fd3b4', '#4cc3ff'];
  for (let i = 0; i < 90; i++) {
    const bit = document.createElement('span');
    bit.className = 'confetti';
    bit.style.left = Math.random() * 100 + 'vw';
    bit.style.background = colours[i % colours.length];
    bit.style.animationDelay = Math.random() + 's';
    document.body.appendChild(bit);
    setTimeout(() => bit.remove(), 3500);
  }
}
// Ask before deleting
document.querySelectorAll('form[data-confirm]').forEach(f =>
  f.addEventListener('submit', e => { if (!confirm(f.dataset.confirm)) e.preventDefault(); }));
