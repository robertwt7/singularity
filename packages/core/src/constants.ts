/**
 * The line a person reads aloud to clone their voice. It doubles as the reference transcript
 * the voice model needs, and the server refuses reference audio recorded without it.
 */
export const CONSENT_LINE =
  'This is my own voice, and I consent to Singularity using it to speak for me in this session.'
