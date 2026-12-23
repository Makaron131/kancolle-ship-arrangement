import { ref } from 'vue'

export type MessageType = 'info' | 'success' | 'error'

/** 顶部居中的提示条：全局只有一条，后调用的覆盖前一条并重新计时 */
export const messageText = ref('')
export const messageType = ref<MessageType>('info')
let timer: number | undefined

export function message(text: string, type: MessageType = 'info', ms = 2000) {
  messageText.value = text
  messageType.value = type
  window.clearTimeout(timer)
  timer = window.setTimeout(() => (messageText.value = ''), ms)
}
