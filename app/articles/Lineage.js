// A family tree of software projects: a box for each, joined to the one it was
// built from. The line that led somewhere runs down, and forks that ended there
// sit to the right of their parent. Pointing at a box picks out the ones it
// descends from, which are the list items around it, so articles.css does that.

function family(item, items) {
  const forks = items.filter((other) => other.from === item.id).map((fork) => family(fork, items))
  // The fork with the most below it carries on down. If none has any, they all
  // go to the side, unless there's only one.
  const size = (fork) => fork.forks.reduce((sum, below) => sum + 1 + size(below), 0)
  const largest = forks.toSorted((a, b) => size(b) - size(a))[0]
  const main = largest && (forks.length === 1 || size(largest) > 0) ? largest : null
  return { ...item, forks, main, side: forks.filter((fork) => fork !== main) }
}

const branches = (node) => node.side.length > 0 || (node.main !== null && branches(node.main))

function Fork({ node, parent }) {
  return (
    <li className="fork">
      <a href={node.href} target="_blank" rel="noreferrer" data-ended={node.active === false ? '' : undefined}>
        <span className="fork-name">{node.name}</span>
        <span className="fork-year">{node.year}</span>
        <small>
          {parent && <span className="visually-hidden">From {parent.name}. </span>}
          {node.note}
          {node.active === false && <span className="visually-hidden">. No longer developed</span>}
        </small>
      </a>
      {node.side.length > 0 && (
        <ul className="fork-side">
          {node.side.map((fork) => (
            <Fork key={fork.id} node={fork} parent={node} />
          ))}
        </ul>
      )}
      {node.main && (
        <ul className="fork-main">
          <Fork node={node.main} parent={node} />
        </ul>
      )}
    </li>
  )
}

export default function Lineage({ items }) {
  const families = items.filter((item) => !item.from).map((item) => family(item, items))
  const branching = families.filter(branches).length
  return (
    <figure className="lineage">
      <div
        className="lineage-families"
        style={{ '--families': families.length, '--branching': branching }}
      >
        {families.map((root) => (
          <ul key={root.id} className="lineage-family" data-branches={branches(root) ? '' : undefined}>
            <Fork node={root} />
          </ul>
        ))}
        <figcaption>
          Each slicer is joined to the one it was built from. Dashed boxes are no longer developed.
        </figcaption>
      </div>
    </figure>
  )
}
