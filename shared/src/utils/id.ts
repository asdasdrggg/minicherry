let counter = 0

export function createId(prefix: string): string {
  counter += 1
  return `${prefix}_${Date.now().toString(36)}_${counter.toString(36)}_${Math.random()
    .toString(36)
    .slice(2, 8)}`
}

export function createOrderNo(date = new Date()): string {
  counter += 1
  const pad = (value: number) => value.toString().padStart(2, '0')
  return `CH${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}${pad(
    date.getHours()
  )}${pad(date.getMinutes())}${pad(date.getSeconds())}${counter.toString().padStart(4, '0')}`
}

export function createAftersaleNo(date = new Date()): string {
  counter += 1
  const pad = (value: number) => value.toString().padStart(2, '0')
  return `AS${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}${counter
    .toString()
    .padStart(4, '0')}`
}
