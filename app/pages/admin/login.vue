<script setup lang="ts">
definePageMeta({ layout: 'admin' })
useSeoMeta({ title: 'Kyçu · Paneli zero6auto' })

const { load, signIn, available } = useAdmin()
const email = ref('')
const password = ref('')
const error = ref('')
const busy = ref(false)

// Already signed in: straight to the cars.
onMounted(async () => { if (await load(true)) await navigateTo('/admin') })

async function submit() {
  if (busy.value) return
  busy.value = true
  error.value = ''
  try {
    await signIn(email.value, password.value)
    await navigateTo('/admin')
  } catch (err) {
    error.value = adminError(err).message
    password.value = ''
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <div class="lg">
    <form class="ad-card lg-card" novalidate @submit.prevent="submit">
      <h1 class="ad-h1 display">Kyçu në panel</h1>
      <p class="muted lg-lead">Vetëm për stafin e zero6auto.</p>
      <p v-if="!available" class="ad-alert ad-alert--bad" role="alert">Paneli nuk është i disponueshëm në këtë server (nuk ka bazë të dhënash).</p>
      <p v-if="error" class="ad-alert ad-alert--bad" role="alert">{{ error }}</p>
      <div class="ad-field">
        <label for="lg-email">Email</label>
        <input id="lg-email" v-model.trim="email" class="ad-input" type="email" name="email" autocomplete="username" required autofocus>
      </div>
      <div class="ad-field">
        <label for="lg-pass">Fjalëkalimi</label>
        <input id="lg-pass" v-model="password" class="ad-input" type="password" name="password" autocomplete="current-password" required>
      </div>
      <button type="submit" class="btn btn-acc btn-lg" :disabled="busy || !email || !password">{{ busy ? 'Duke u kyçur…' : 'Kyçu' }}</button>
    </form>
  </div>
</template>

<style scoped>
.lg { display: flex; justify-content: center; padding-top: 6vh; }
.lg-card { width: min(420px, 100%); display: flex; flex-direction: column; gap: 16px; }
.lg-lead { margin: -8px 0 4px; font-size: 14.5px; }
.lg-card .btn:disabled { opacity: .55; cursor: not-allowed; }
</style>
