export class DemoTimestamp {
  seconds: number;
  nanoseconds: number;

  constructor(seconds: number, nanoseconds: number = 0) {
    this.seconds = Math.floor(seconds);
    this.nanoseconds = Math.floor(nanoseconds);
  }

  toDate(): Date {
    return new Date(this.seconds * 1000 + Math.floor(this.nanoseconds / 1e6));
  }

  toMillis(): number {
    return this.seconds * 1000 + Math.floor(this.nanoseconds / 1e6);
  }

  isEqual(other: DemoTimestamp): boolean {
    return (
      other instanceof DemoTimestamp &&
      this.seconds === other.seconds &&
      this.nanoseconds === other.nanoseconds
    );
  }

  valueOf(): string {
    return String(this.toMillis());
  }

  toJSON(): { __demoType: "Timestamp"; seconds: number; nanoseconds: number } {
    return {
      __demoType: "Timestamp",
      seconds: this.seconds,
      nanoseconds: this.nanoseconds,
    };
  }

  static now(): DemoTimestamp {
    return DemoTimestamp.fromMillis(Date.now());
  }

  static fromDate(date: Date): DemoTimestamp {
    return DemoTimestamp.fromMillis(date.getTime());
  }

  static fromMillis(millis: number): DemoTimestamp {
    const seconds = Math.floor(millis / 1000);
    const nanoseconds = (millis - seconds * 1000) * 1e6;
    return new DemoTimestamp(seconds, nanoseconds);
  }
}

export function tsDaysAgo(days: number): DemoTimestamp {
  return DemoTimestamp.fromMillis(Date.now() - days * 86400000);
}

export function tsDaysFromNow(days: number): DemoTimestamp {
  return DemoTimestamp.fromMillis(Date.now() + days * 86400000);
}

export function isoDaysAgo(days: number): string {
  const d = new Date(Date.now() - days * 86400000);
  return d.toISOString().slice(0, 10);
}

export function isoDaysFromNow(days: number): string {
  const d = new Date(Date.now() + days * 86400000);
  return d.toISOString().slice(0, 10);
}
