"""Guard test ensuring no async FastAPI route performs purely synchronous I/O."""

import inspect

from fastapi.routing import APIRoute

from app.main import app

ALLOW_NO_AWAIT = {"root", "health_check"}


def test_no_blocking_async_routes() -> None:
    offenders: list[str] = []
    for route in app.routes:
        if not isinstance(route, APIRoute):
            continue
        fn = route.endpoint
        if fn.__name__ in ALLOW_NO_AWAIT:
            continue
        if inspect.iscoroutinefunction(fn):
            src = inspect.getsource(fn)
            if "await " not in src and "async with " not in src and "async for " not in src:
                offenders.append(f"{route.path} ({fn.__module__}.{fn.__name__})")

    assert not offenders, (
        "Async route handlers without `await` block the event loop; "
        f"convert to `def` or use `asyncio.to_thread`: {offenders}"
    )
