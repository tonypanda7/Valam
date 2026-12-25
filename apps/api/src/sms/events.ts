// The phone can disconnect while a long local inference batch runs.
type Status = { running: boolean; success: number; skipped: number; failed: number }
export const jobs = new Map<string, Status>()
export const io = {
  to(userId: string) {
    return {
      emit(event: string, _payload: unknown) {
        const status = jobs.get(userId)
        if (status && event === 'new_transaction') status.success++
      },
    }
  },
}
