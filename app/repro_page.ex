defmodule HologramSkeleton.ReproPage do
  use Hologram.Page

  alias HologramSkeleton.Repro.Pipeline

  route "/repro"

  layout HologramSkeleton.DefaultLayout

  def init(_params, component, _server), do: put_state(component, :result, "not run yet")

  def template do
    ~HOLO"""
    <button id="run" $click="run">run in the browser</button>
    <p id="result">{@result}</p>
    """
  end

  def action(:run, _params, component) do
    put_state(component, :result, Integer.to_string(Pipeline.run(0)))
  end
end
