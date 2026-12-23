export type ObserveReferenceCount = (day:string,count:number)=>void;
export function retryReferenceAllocation<T>(
  run:(observe:ObserveReferenceCount)=>Promise<T>,
  readCount:(day:string)=>Promise<number>,
  maxAttempts?:number
):Promise<T>;
