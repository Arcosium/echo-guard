"""Build the booth course. Time is measured in simulation ticks, not frames."""
from pathlib import Path
import json

HZ = 60
DURATION = 20 * HZ
# Each risky flight line offers a pair of crates. Early collection is safe.
# Subsequent entries are (start tick, lane, optional second impact).
SECTORS = [(144, -1, True), (315, 2, False), (486, 0, True),
           (657, -2, False), (828, 1, True), (999, -1, True)]


def build():
    cargo = [[60, 0], [102, -1]]
    fire = []
    for start, lane, double in SECTORS:
        cargo.extend([[start, lane], [start + 27, lane], [start + 110, lane // 2]])
        fire.append([start + 12, lane])
        if double:
            fire.append([start + 46, lane])
    cargo.extend([[1150, 0], [1185, 1]])
    for events in cargo, fire:
        assert events == sorted(events)
        assert all(0 < t < DURATION and -2 <= x <= 2 for t, x in events)
    return dict(hz=HZ, duration=DURATION, cargo=cargo, fire=fire)


if __name__ == '__main__':
    Path(__file__).with_name('course.js').write_text(
        'const course = ' + json.dumps(build()) + ';\n', encoding='utf-8')
