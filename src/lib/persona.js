const PERSONA_SRC = 'https://cdn.withpersona.com/dist/persona-v4.12.js'

let loading = null

export function loadPersonaSdk() {
  if (window.Persona) return Promise.resolve(window.Persona)
  if (loading) return loading
  loading = new Promise((resolve, reject) => {
    const existing = document.querySelector(`script[src="${PERSONA_SRC}"]`)
    if (existing && window.Persona) {
      resolve(window.Persona)
      return
    }
    const script = existing || document.createElement('script')
    script.src = PERSONA_SRC
    script.async = true
    script.onload = () => resolve(window.Persona)
    script.onerror = () => {
      loading = null
      reject(new Error('Could not load identity verification.'))
    }
    if (!existing) document.head.appendChild(script)
  })
  return loading
}

export async function openPersonaInquiry({ templateId, environment, referenceId, onComplete, onCancel, onError }) {
  const Persona = await loadPersonaSdk()
  if (!Persona?.Client) throw new Error('Identity verification is unavailable.')
  const client = new Persona.Client({
    templateId,
    environmentId: environment,
    environment,
    referenceId,
    onComplete: (inquiry) => onComplete?.(inquiry),
    onCancel: (inquiry) => onCancel?.(inquiry),
    onError: (error) => onError?.(error),
  })
  client.open()
  return client
}
