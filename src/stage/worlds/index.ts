import type { RoomKey } from '../palette';
import type { StageTools, World } from '../world';
import { GraphWorld } from './graph';
import { HeapWorld } from './heap';
import { HomeWorld } from './home';
import { ListWorld } from './list';
import { PathWorld } from './path';
import { SortWorld } from './sort';
import { TurnstileWorld } from './turnstile';

export function createWorld(room: RoomKey, tools: StageTools): World {
  switch (room) {
    case 'home':
      return new HomeWorld(tools) as World;
    case 'sorting':
      return new SortWorld(tools) as World;
    case 'graph':
      return new GraphWorld(tools) as World;
    case 'pathfinding':
      return new PathWorld(tools) as World;
    case 'heap':
      return new HeapWorld(tools) as World;
    case 'linked-list':
      return new ListWorld(tools) as World;
    case 'state-machine':
      return new TurnstileWorld(tools) as World;
  }
}
