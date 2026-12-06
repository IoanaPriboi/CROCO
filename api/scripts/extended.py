"""Compatibility entry point for Gabi's extension (origin 72f2bcb).

The only calculation now lives in app.behavioral. Same arguments as behavioral.py.
Explicit --pool-surfaces is required for mixed screens. Old reports stay unchanged.
"""
from behavioral import main

if __name__ == '__main__':
    raise SystemExit(main())
