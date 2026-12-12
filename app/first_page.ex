defmodule HologramSkeleton.FirstPage do
  use Hologram.Page

  route "/first"

  layout HologramSkeleton.DefaultLayout

  state :count, :integer, default: 0

  def template do
    ~HOLO"""
    <h1>First page</h1>
    <p>Count: <span id="count">{@count}</span></p>
    <button id="add" $click="add">Add one</button>
    <button id="go" $click="go">Go to the second page</button>
    """
  end

  def action(:add, _params, component) do
    put_state(component, :count, component.state.count + 1)
  end

  def action(:go, _params, component) do
    put_page(component, HologramSkeleton.SecondPage)
  end
end
