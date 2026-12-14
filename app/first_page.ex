defmodule HologramSkeleton.FirstPage do
  use Hologram.Page

  alias Hologram.UI.Link

  route "/first"

  layout HologramSkeleton.DefaultLayout

  state :waiting, :boolean, default: false

  def template do
    ~HOLO"""
    <h1>First page</h1>
    <p>Status: <span id="status">{if @waiting do "waiting" else "idle" end}</span></p>
    <button id="start" $click="start">Start</button>
    <Link to={HologramSkeleton.SecondPage}>Go to the second page</Link>
    """
  end

  # Shows "waiting" now, and "idle" again 3 seconds later.
  def action(:start, _params, component) do
    component
    |> put_state(:waiting, true)
    |> put_action(name: :finish, delay: 3_000)
  end

  def action(:finish, _params, component) do
    put_state(component, :waiting, false)
  end
end
