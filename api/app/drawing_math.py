"""Pure descriptive math. Thresholds and units are specified in the shared contract."""
import bisect
import math
import statistics

SPATIAL_STEP = .005
MAX_SPATIAL_INTERVALS = 4096
SHAPE_SAMPLES = 128


def quantile(values, p):
    ordered = sorted(values)
    if not ordered:
        raise ValueError('Empty quantile')
    position = (len(ordered) - 1) * p
    lower = int(math.floor(position))
    fraction = position - lower
    return ordered[lower] + fraction * (ordered[min(lower + 1, len(ordered) - 1)] - ordered[lower])


def mad(values):
    center = statistics.median(values)
    return statistics.median(abs(v - center) for v in values)


def projected(x, y, width, height):
    # Scaling first avoids overflow in the diagonal for extreme finite inputs.
    scale = max(width, height)
    w, h = width / scale, height / scale
    diagonal = math.hypot(w, h)
    return (x * w / diagonal, y * h / diagonal)


def distance(a, b):
    return math.hypot(a[0] - b[0], a[1] - b[1])


def segments(runs):
    return [(a, b, distance(a, b)) for run in runs for a, b in zip(run, run[1:]) if distance(a, b) > 0]


def sample_segments(edges, positions):
    """Arc-length lookup never interpolates across a pen-up or observation gap."""
    cumulative = []
    total = 0.0
    for _, _, length in edges:
        total += length
        cumulative.append(total)
    result = []
    for position in positions:
        i = min(bisect.bisect_right(cumulative, position), len(edges) - 1)
        a, b, length = edges[i]
        before = cumulative[i - 1] if i else 0
        f = min(1.0, max(0.0, (position - before) / length))
        result.append((a[0] + f * (b[0] - a[0]), a[1] + f * (b[1] - a[1])))
    return result


def directions(runs):
    headings, turns = [], []
    intervals = 0
    for run in runs:
        edges = segments([run])
        total = sum(e[2] for e in edges)
        count = int(math.floor(total / SPATIAL_STEP + 1e-10))
        intervals += count
        if intervals > MAX_SPATIAL_INTERVALS:
            return [], [], 'spatial-sample-limit'
        if count < 1:
            continue
        points = sample_segments(edges, (k * SPATIAL_STEP for k in range(count + 1)))
        previous = None
        for a, b in zip(points, points[1:]):
            dx, dy = b[0] - a[0], b[1] - a[1]
            if math.hypot(dx, dy) < 1e-12:
                previous = None
                continue
            headings.append(math.atan2(dy, dx) % (2 * math.pi))
            if previous is not None:
                px, py = previous
                turns.append(abs(math.atan2(px * dy - py * dx, px * dx + py * dy)))
            previous = (dx, dy)
    return headings, turns, None


def direction_entropy(headings):
    bins = [0] * 8
    for angle in headings:
        bins[min(7, int(angle / (2 * math.pi) * 8))] += 1
    return -sum((n / len(headings)) * math.log(n / len(headings)) for n in bins if n) / math.log(8)


def shape_points(runs):
    edges = segments(runs)
    total = sum(e[2] for e in edges)
    if not edges or total <= 0:
        return None
    points = [p for run in runs for p in run]
    xmin, xmax = min(p[0] for p in points), max(p[0] for p in points)
    ymin, ymax = min(p[1] for p in points), max(p[1] for p in points)
    scale = max(xmax - xmin, ymax - ymin)
    if scale <= 0:
        return None
    center = ((xmin + xmax) / 2, (ymin + ymax) / 2)
    sampled = sample_segments(edges, (total * i / (SHAPE_SAMPLES - 1) for i in range(SHAPE_SAMPLES)))
    return [((x - center[0]) / scale, (y - center[1]) / scale) for x, y in sampled]


def compare_shapes(a, b):
    nearest = (statistics.fmean(min(distance(p, q) for q in b) for p in a)
               + statistics.fmean(min(distance(q, p) for p in a) for q in b)) / 2
    ordered = statistics.fmean(distance(p, q) for p, q in zip(a, b))
    return nearest, ordered
