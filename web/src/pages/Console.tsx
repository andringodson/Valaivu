import { WithBends } from '../ui'

export default function Console() {
  return <WithBends>{(file) => <div className="page"><h1>{file.count} bends</h1></div>}</WithBends>
}
