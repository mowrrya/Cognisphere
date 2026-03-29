import asyncio
from services.orchestrator import ExecutionEngine

async def main():
    engine = ExecutionEngine()
    try:
        res = await engine.run('verify vendor open_ai')
        print('SUCCESS:', res)
    except Exception as e:
        import traceback
        traceback.print_exc()

asyncio.run(main())
