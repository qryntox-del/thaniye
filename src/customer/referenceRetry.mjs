// Firestore transactions normally retry optimistic conflicts. When the rules
// reject a stale counter increment first, the SDK may surface permission-denied
// instead. Retry ONLY after a server read confirms another allocation advanced
// that exact counter. Never retry a denied write with an unchanged counter.
export async function retryReferenceAllocation(run, readCount, maxAttempts = 4) {
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    let observed;
    try {
      return await run((day, count) => { observed = { day, count }; });
    } catch (error) {
      if (error?.code !== 'permission-denied' || !observed || attempt + 1 >= maxAttempts) throw error;
      // Let the winning commit become visible, then use a server read.
      await new Promise(resolve => setTimeout(resolve, 80 + attempt * 60));
      let latest;
      try { latest = await readCount(observed.day); } catch { throw error; }
      if (!Number.isSafeInteger(latest) || latest <= observed.count) throw error;
    }
  }
  throw new Error('Reference allocation could not finish. Please retry.');
}
