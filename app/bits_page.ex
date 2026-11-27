defmodule HologramSkeleton.BitsPage do
  use Hologram.Page

  route "/bits"

  layout HologramSkeleton.DefaultLayout

  def init(_params, component, _server) do
    put_state(component, server: results(1, 1023), client: "not run yet")
  end

  def template do
    ~HOLO"""
    <button id="run" $click="run">run in the browser</button>
    <p id="server">{@server}</p>
    <p id="client">{@client}</p>
    """
  end

  def action(:run, _params, component) do
    put_state(component, :client, results(1, 1023))
  end

  # The numbers come in as arguments, so nothing is worked out when the module is compiled.
  def results(one, exponent) do
    <<a, b, c, d, e, f, g, h>> = <<one::64>>
    <<i, j, k, l, m>> = <<one::40>>
    <<n, o, p, q>> = <<one::32>>
    <<r, s, t, u, v, w, x, y>> = <<one::little-64>>
    <<float::float>> = <<0::1, exponent::11, one::52>>

    "64 bits = #{a},#{b},#{c},#{d},#{e},#{f},#{g},#{h}; " <>
      "40 bits = #{i},#{j},#{k},#{l},#{m}; " <>
      "32 bits = #{n},#{o},#{p},#{q}; " <>
      "little 64 bits = #{r},#{s},#{t},#{u},#{v},#{w},#{x},#{y}; " <>
      "float = #{Float.to_string(float)}"
  end
end
