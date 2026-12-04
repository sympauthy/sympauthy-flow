import { describe, expect, it } from 'vitest'
import { nextTick, reactive, ref } from 'vue'
import { joinNameParts, useDisplayNameFollowing } from '@/utils/DisplayNameUtils'

describe('joinNameParts', () => {
  it('joins the parts holding something with single spaces', () => {
    expect(joinNameParts(['Ada', undefined, ' Lovelace '])).toBe('Ada Lovelace')
    expect(joinNameParts(['', '  ', undefined])).toBe('')
  })
})

describe('useDisplayNameFollowing', () => {
  function makeForm(values: Record<string, unknown>) {
    const form = reactive({
      values,
      setFieldValue(field: string, value: unknown) {
        form.values[field] = value
      }
    })
    return form
  }

  it('fills the display name in from the name parts until the person edits it', async () => {
    const form = makeForm({})
    const { following, start } = useDisplayNameFollowing(form, ref(['given_name', 'family_name']))
    start(false)
    form.values.given_name = 'Ada'
    form.values.family_name = 'Lovelace'
    await nextTick()
    expect(form.values.name).toBe('Ada Lovelace')
    expect(following.value).toBe(true)

    form.values.name = 'Countess'
    await nextTick()
    form.values.given_name = 'Augusta'
    await nextTick()
    expect(form.values.name).toBe('Countess')
    expect(following.value).toBe(false)
  })

  it('starts on the name parts the step answers', () => {
    const form = makeForm({ given_name: 'Ada', family_name: 'Lovelace' })
    useDisplayNameFollowing(form, ref(['given_name', 'family_name'])).start(false)
    expect(form.values.name).toBe('Ada Lovelace')
  })

  it('never replaces a display name the step answers, nor one drawn beside no name part', () => {
    const answered = makeForm({ given_name: 'Ada', name: 'Countess' })
    expect(useDisplayNameFollowing(answered, ref(['given_name'])).start(true)).toBeUndefined()
    expect(answered.values.name).toBe('Countess')

    const alone = makeForm({})
    const { following, start } = useDisplayNameFollowing(alone, ref([]))
    start(false)
    expect(following.value).toBe(false)
    expect(alone.values.name).toBeUndefined()
  })
})
