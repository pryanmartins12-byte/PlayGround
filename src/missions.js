import * as THREE from 'three';

const dist2D = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

export class MissionManager {
  constructor(game) {
    this.game = game;
    this.stage = -1;
    this.wait = 0;
    this.enemies = [];
    this.fareTimer = 0;
    this.fareDest = null;
    this.started = false;
    this.missionName = '';
    this.lastStage = -1;
  }

  start() {
    if (this.started) return;
    this.started = true;
    this.setStage(0);
  }

  setStage(n) {
    this.stage = n;
    this.lastStage = n;
    const g = this.game;
    if (n === 0) {
      g.ui.setObjective("COUSIN, IT'S ROMAN", 'Get in the yellow Sentinel parked by the curb.');
      g.setMarker(g.city.landmarks.starterCar, 'mission');
      g.dialogue('ROMAN', "Cousin! Welcome to Liberty City. There's a yellow Sentinel by the curb. Bring it to the cab depot.", 6.5);
    } else if (n === 1) {
      g.ui.setObjective("COUSIN, IT'S ROMAN", 'Drive to Roman\'s Cab Depot in Hove Beach.');
      g.setMarker(g.city.landmarks.cabDepot, 'mission');
      g.dialogue('ROMAN', 'Good. Now get to the depot before I lose my business. And try not to scratch the paint!', 5.5);
    } else if (n === 2) {
      this.missionName = 'UNCLE VLAD';
      g.ui.setObjective('UNCLE VLAD', 'Meet Vlad at the Liberty Docks.');
      g.setMarker(g.city.landmarks.docks, 'mission');
      g.dialogue('ROMAN', 'Vlad wants his money at the docks. He is... not a patient man, cousin.', 5.5);
    } else if (n === 3) {
      g.ui.setObjective('UNCLE VLAD', 'Take out Vlad\'s men.');
      g.setMarker(g.city.landmarks.docks, 'mission');
      g.dialogue('VLAD', 'You\'re late, Yankee. Boys, teach this peasant some manners.', 4.5);
      const d = g.city.landmarks.docks;
      this.enemies = g.spawnEnemies([
        { x: d.x - 7, z: d.z - 4 },
        { x: d.x + 8, z: d.z + 2 },
        { x: d.x + 1, z: d.z + 10 },
      ]);
    } else if (n === 4) {
      g.setWanted(2);
      g.ui.setObjective('UNCLE VLAD', 'Lose the police heat.');
      g.clearMarker();
      g.dialogue('ROMAN', 'You made it! Get out of there, the cops are coming. Lose the heat!', 5.5);
    } else if (n === 5) {
      g.ui.setObjective('FREE ROAM', 'Liberty City is yours. Explore Broker.');
      g.clearMarker();
      g.addCash(1500);
      g.ui.missionPassed('CLEAN GETAWAY', 1500, 'THE HEAT IS OFF');
      g.dialogue('ROMAN', 'Beautiful! We are rich! Well... less poor. Come by the depot for work.', 6);
      this.wait = 5;
    } else if (n === 6) {
      g.ui.setObjective('TAXI WORK', 'Start a shift at Roman\'s Cab Depot.');
      g.setMarker(g.city.landmarks.cabDepot, 'mission');
    } else if (n === 7) {
      const dests = [
        { name: 'the Algonquin skyline', x: 36, z: -40 },
        { name: 'Northwood', x: -72, z: -144 },
        { name: 'Bohan', x: 144, z: -72 },
        { name: 'the Liberty Docks', x: 36, z: 218 },
        { name: 'Middle Park', x: 72, z: -72 },
      ];
      this.fareDest = dests[Math.floor(Math.random() * dests.length)];
      this.fareTimer = 105;
      g.ui.setObjective('TAXI WORK', `Drive the fare to ${this.fareDest.name}. ${Math.ceil(this.fareTimer)}s`);
      g.setMarker(this.fareDest, 'mission');
      g.dialogue('FARE', 'Can you get me there fast? I\'m late already.', 4);
    }
  }

  update(dt) {
    if (!this.started) return;
    const g = this.game;
    const p = g.player.root.position;
    if (this.stage === 0) {
      if (g.currentCar === g.starterCar) {
        this.setStage(1);
      }
    } else if (this.stage === 1) {
      if (g.currentCar && dist2D(p, g.city.landmarks.cabDepot) < 11) {
        g.ui.missionPassed("COUSIN, IT'S ROMAN", 500, 'ROMAN\'S CAB DEPOT');
        g.addCash(500);
        g.dialogue('ROMAN', 'Cousin! You made it. Come inside, we have business to discuss.', 5);
        this.stage = 99;
        this.wait = 4.5;
      }
    } else if (this.stage === 99) {
      this.wait -= dt;
      if (this.wait <= 0) this.setStage(2);
    } else if (this.stage === 2) {
      if (dist2D(p, g.city.landmarks.docks) < 13) {
        this.setStage(3);
      }
    } else if (this.stage === 3) {
      this.enemies = this.enemies.filter((e) => e && !e.dead);
      const alive = this.enemies.length;
      if (alive === 0) {
        g.ui.missionPassed('UNCLE VLAD', 1000, 'VLAD\'S MEN ELIMINATED');
        g.addCash(1000);
        this.stage = 98;
        this.wait = 2;
      }
    } else if (this.stage === 98) {
      this.wait -= dt;
      if (this.wait <= 0) this.setStage(4);
    } else if (this.stage === 4) {
      if (g.wanted === 0) {
        this.stage = 97;
        this.wait = 1.2;
      }
    } else if (this.stage === 97) {
      this.wait -= dt;
      if (this.wait <= 0) this.setStage(5);
    } else if (this.stage === 5) {
      this.wait -= dt;
      if (this.wait <= 0) this.setStage(6);
    } else if (this.stage === 6) {
      if (dist2D(p, g.city.landmarks.cabDepot) < 9) {
        this.setStage(7);
      }
    } else if (this.stage === 7) {
      this.fareTimer -= dt;
      g.ui.setObjectiveDistance(dist2D(p, this.fareDest));
      g.ui.setObjective('TAXI WORK', `Drive the fare to ${this.fareDest.name}. ${Math.max(0, Math.ceil(this.fareTimer))}s`);
      if (dist2D(p, this.fareDest) < 10) {
        g.addCash(300);
        g.ui.missionPassed('FARE DELIVERED', 300, 'NICE DRIVING');
        this.stage = 6;
        g.ui.toast('FARE COMPLETE  ·  +$300');
        this.wait = 3;
      } else if (this.fareTimer <= 0) {
        g.ui.toast('FARE FAILED  ·  TOO SLOW');
        this.stage = 6;
      }
    }
    if (this.stage !== 7) {
      const marker = g.markerPos;
      if (marker) g.ui.setObjectiveDistance(dist2D(p, marker));
    }
  }
}
