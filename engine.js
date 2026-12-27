// Cargo and fire share a clock. A route stores positions, never collision outcomes.
class Flight {
  constructor() {
    this.route = new Float64Array(course.duration + 1);
    this.first = 0;
    this.hits = [];
    this.run(false);
  }
  run(guard) {
    if(guard){
      this.echoShots=this.shots;
      this.firstKills=this.down.size;
    }
    this.shots=[];
    this.last=this.impact=null;
    this.damage=new Uint8Array(15);
    this.down=new Set();
    this.stopped=new Set();
    this.nextRound=0;
    this.guard = guard;
    this.tick = this.x = this.cargo = this.nextBox = this.nextShot = 0;
    this.shieldUntil = this.blocks = 0;
    this.charges = guard ? 3 : 0;
  }
  shield() {
    if (!this.charges || this.tick < this.shieldUntil || this.tick >= course.duration) return false;
    this.charges--;
    this.shieldUntil = this.tick + course.hz;
    return true;
  }
  fire(shoot) {
    if(this.tick<this.nextRound || this.tick>=course.duration)return;
    this.nextRound=this.tick+(this.guard?30:6);
    const shot=shoot(this);
    this.shots.push(shot);
    this.last=shot;
    if(shot.id!==undefined){
      this.damage[shot.id]+=this.guard?3:1;
      if(this.damage[shot.id]>=3){
        this.down.add(shot.id);
        shot.kill=true;
      }
      this.impact=shot;
    }else if(shot.intercept!==undefined){
      this.stopped.add(shot.intercept);
      this.impact=shot;
    }
    return shot;
  }
  advance(to, target, signal, trigger) {
    while (this.tick < Math.min(to, course.duration)) {
      const t = ++this.tick;
      if (this.guard) this.x = this.route[t];
      else {
        const dx = Math.max(-.13, Math.min(.13, target - this.x));
        this.route[t] = this.x = Math.max(-2, Math.min(2, this.x + dx));
      }
      if(trigger)trigger();
      if (course.cargo[this.nextBox]?.[0] === t) {
        const lane = course.cargo[this.nextBox++][1];
        if (Math.abs(lane - this.x) <= .51) {
          this.cargo++;
          signal('pickup', t);
        }
      }
      if (course.fire[this.nextShot]?.[0] === t) {
        const lane = course.fire[this.nextShot++][1];
        if (Math.abs(lane - this.x) <= .59) {
          if (!this.guard) this.hits.push(t);
          if (t <= this.shieldUntil || this.stopped.has(t)) {
            this.blocks++;
            signal('block', t);
          } else {
            this.cargo = Math.max(0, this.cargo - 1);
            signal('hit', t);
          }
        }
      }
    }
    if (!this.guard) this.first = this.cargo;
  }
}
