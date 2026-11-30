import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { type ClientReferenceResource, getClientName } from '@/client/model/ClientReferenceResource'

/**
 * What frames every page of the session the pages were reached with, loaded once before the first
 * of them is drawn. Its languages are not kept: they only choose the one the pages draw in.
 */
export const useSessionContext = defineStore('sessionContext', () => {
  /** The client the session was started for; absent where none is known. */
  const client = ref<ClientReferenceResource>()

  /** The name the pages give the application asking, or undefined where they name none. */
  const clientName = computed(() => getClientName(client.value))

  return { client, clientName }
})
