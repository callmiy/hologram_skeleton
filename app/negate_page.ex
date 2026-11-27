defmodule HologramSkeleton.NegatePage do
  use Hologram.Page

  route "/negate"

  layout HologramSkeleton.DefaultLayout

  def init(_params, component, _server) do
    put_state(component, server: results(0.0, 1.5), client: "not run yet")
  end

  def template do
    ~HOLO"""
    <button id="run" $click="run">run in the browser</button>
    <p id="server">{@server}</p>
    <p id="client">{@client}</p>
    """
  end

  def action(:run, _params, component) do
    put_state(component, :client, results(0.0, 1.5))
  end

  # The numbers come in as arguments, so nothing is worked out when the module is compiled.
  def results(zero, factor) do
    negative_zero = zero * (0 - factor)

    "-(#{Float.to_string(zero)}) = #{Float.to_string(-zero)}; " <>
      "-(#{Float.to_string(negative_zero)}) = #{Float.to_string(-negative_zero)}"
  end
end
