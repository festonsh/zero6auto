<template>
  <div class="sk card" aria-hidden="true">
    <span class="sk-b sk-img" />
    <span class="sk-b sk-l1" />
    <span class="sk-b sk-l2" />
    <span class="sk-b sk-box" />
    <span class="sk-b sk-btn" />
  </div>
</template>

<style scoped>
.sk { padding: 10px; display: flex; flex-direction: column; gap: 14px; }
.sk-b {
  display: block; border-radius: 10px;
  background: linear-gradient(100deg, var(--bg) 30%, var(--surface-2) 50%, var(--bg) 70%) 0 0 / 300% 100%;
  animation: sk-shine 1.3s linear infinite;
}
.sk-img { aspect-ratio: 16 / 10; border-radius: 12px; }
.sk-l1 { height: 26px; width: 62%; margin: 4px 12px 0; }
.sk-l2 { height: 14px; width: 40%; margin: 0 12px; }
.sk-box { height: 96px; border-radius: var(--r-sm); }
.sk-btn { height: 50px; border-radius: var(--r-pill); }
@keyframes sk-shine { from { background-position: 100% 0; } to { background-position: -50% 0; } }
</style>
