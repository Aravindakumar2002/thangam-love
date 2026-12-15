import { ButterflySwarm, type ButterflySwarmProps } from './ButterflySwarm'

/**
 * A single (hero) butterfly. It is a one-instance swarm so it shares the exact same
 * geometry, material and shader program as every other butterfly.
 */
export function Butterfly(props: Omit<ButterflySwarmProps, 'count' | 'spawnInterval'>) {
  return <ButterflySwarm count={1} trailRate={14} scale={1.5} {...props} />
}
