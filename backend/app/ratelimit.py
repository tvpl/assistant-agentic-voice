"""Rate limiting simples (token bucket) por conexão WebSocket."""
from __future__ import annotations

import time


class TokenBucket:
    """Permite até `rate` eventos por minuto, com pequena rajada.

    `rate <= 0` desabilita o limite (sempre permite).
    """

    def __init__(self, rate_per_min: int) -> None:
        self.rate_per_min = rate_per_min
        self.capacity = max(1, rate_per_min)
        self.tokens = float(self.capacity)
        self.refill_per_s = rate_per_min / 60.0
        self.updated = time.monotonic()

    def allow(self) -> bool:
        if self.rate_per_min <= 0:
            return True
        now = time.monotonic()
        self.tokens = min(
            self.capacity, self.tokens + (now - self.updated) * self.refill_per_s
        )
        self.updated = now
        if self.tokens >= 1.0:
            self.tokens -= 1.0
            return True
        return False
