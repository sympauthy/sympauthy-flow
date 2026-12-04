import { onScopeDispose, type Ref, shallowRef, watch } from 'vue'
import { Temporal } from '@js-temporal/polyfill'
import { useServerClock } from '@/stores/ServerClockStore'
import { getDurationUntil } from '@/utils/DurationUtils'

/**
 * Count down to [date], a date and time in UTC the server published, such as a `resend_date`: the
 * time left until it by the server's clock, which reaches it, or undefined without a date or once it
 * is reached.
 *
 * It ticks every second while the date is to come, starts again when the date changes, and stops
 * with the component that started it: a date set after the component was left starts nothing.
 */
export function useCountdownTo(
  date: Ref<string | undefined>
): Readonly<Ref<Temporal.Duration | undefined>> {
  const serverClock = useServerClock()
  const timeLeft = shallowRef<Temporal.Duration>()
  let interval: ReturnType<typeof setInterval> | undefined = undefined

  const stop = () => {
    if (interval !== undefined) {
      clearInterval(interval)
      interval = undefined
    }
  }

  const update = () => {
    timeLeft.value = getDurationUntil(date.value, serverClock.now())
    if (timeLeft.value === undefined) {
      stop()
    }
  }

  watch(
    date,
    () => {
      update()
      if (timeLeft.value !== undefined && interval === undefined) {
        interval = setInterval(update, 1000)
      }
    },
    { immediate: true }
  )
  onScopeDispose(stop)

  return timeLeft
}
