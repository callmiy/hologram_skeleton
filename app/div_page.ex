defmodule HologramSkeleton.DivPage do
  use Hologram.Page

  route "/div"

  layout HologramSkeleton.DefaultLayout

  def init(_params, component, _server) do
    put_state(component,
      server: results(9_007_199_254_740_993, 3, 894_409_892_244_004.25),
      client: "not run yet"
    )
  end

  def template do
    ~HOLO"""
    <button id="run" $click="run">run in the browser</button>
    <p id="server">{@server}</p>
    <p id="client">{@client}</p>
    """
  end

  def action(:run, _params, component) do
    put_state(component, :client, results(9_007_199_254_740_993, 3, 894_409_892_244_004.25))
  end

  # The numbers come in as arguments, so nothing is worked out when the module is compiled.
  def results(integer, divisor, float) do
    "div = #{div(integer, divisor)}; " <>
      "floor_div = #{Integer.floor_div(integer, divisor)}; " <>
      "rem = #{rem(integer, divisor)}; " <>
      "round = #{Float.to_string(Float.round(float, 2))}; " <>
      "round is the float itself = #{Float.round(float, 2) == float}"
  end
end
