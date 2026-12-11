export async function register() {
    if (process.env.NEXT_RUNTIME !== 'nodejs') return;
    const { startSweeper } = await import('./lib/sweeper.js');
    startSweeper();
}
