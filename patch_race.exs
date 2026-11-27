# Reruns CallGraph.patch/3 on the saved call graph of this app, telling it that modules were edited (nothing
# was), and counts the calls between those modules that are missing afterwards.
#
# Run in a Hologram app that has been built at least once:
#   mix run --no-start patch_race.exs              the modules of the app itself
#   mix run --no-start patch_race.exs Enum List    these modules
alias Hologram.Commons.PLT
alias Hologram.Compiler
alias Hologram.Compiler.CallGraph

runs = 100

build_dir = Hologram.Reflection.build_dir()
{module_info_plt, _path, _dumped_at} = Compiler.maybe_load_module_info_plt(build_dir)
dump = Path.join(build_dir, Hologram.Reflection.call_graph_dump_file_name())

fresh = fn ->
  call_graph = CallGraph.start(module_info_plt: module_info_plt)
  :ok = CallGraph.load(call_graph, dump)
  call_graph
end

saved = fresh.()
graph_modules = CallGraph.modules(saved)
Agent.stop(saved.pid)

wanted =
  case System.argv() do
    [] ->
      app = Mix.Project.config()[:app]
      Application.load(app)
      Application.spec(app, :modules)

    names ->
      Enum.map(names, &Module.concat([&1]))
  end

# Only modules the graph was built for can be patched.
edited = Enum.filter(wanted, &(&1 in graph_modules))

ir_plt = PLT.start()
Compiler.build_missing_ir!(ir_plt, edited)

# The graph's calls from a function of one of those modules to a function of another, after a patch.
patch = fn ->
  call_graph = fresh.()
  diff = %{added_modules: [], edited_modules: edited, removed_modules: []}
  CallGraph.patch(call_graph, ir_plt, diff)

  calls =
    for {{from, _, _}, {to, _, _}} = edge <- CallGraph.edges(call_graph),
        from in edited and to in edited and from != to,
        into: MapSet.new(),
        do: edge

  Agent.stop(call_graph.pid)
  calls
end

# What the patch gives with one task at a time: map_concurrently/3 runs as many as there are schedulers online.
schedulers = :erlang.system_flag(:schedulers_online, 1)
expected = patch.()
:erlang.system_flag(:schedulers_online, schedulers)

lost = for _run <- 1..runs, do: MapSet.size(MapSet.difference(expected, patch.()))

IO.puts("#{length(edited)} modules, #{MapSet.size(expected)} calls between them")

IO.puts(
  "schedulers online: #{System.schedulers_online()}; " <>
    "patches that lost a call: #{Enum.count(lost, &(&1 > 0))} of #{runs}; " <>
    "most lost in one patch: #{Enum.max(lost)}"
)
