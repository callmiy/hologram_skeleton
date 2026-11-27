# Says which calls between the app's own modules are missing from the saved call graph: every call the modules'
# code makes (their IR, built fresh) that the saved graph does not hold.
#
#   mix run --no-start check_graph.exs
alias Hologram.Commons.PLT
alias Hologram.Compiler
alias Hologram.Compiler.CallGraph

app = Mix.Project.config()[:app]
Application.load(app)
app_modules = MapSet.new(Application.spec(app, :modules))

build_dir = Hologram.Reflection.build_dir()
{module_info_plt, _path, _dumped_at} = Compiler.maybe_load_module_info_plt(build_dir)
dump = Path.join(build_dir, Hologram.Reflection.call_graph_dump_file_name())

saved = CallGraph.start(module_info_plt: module_info_plt)
:ok = CallGraph.load(saved, dump)
modules = saved |> CallGraph.modules() |> Enum.filter(&(&1 in app_modules))

ir_plt = PLT.start()
Compiler.build_missing_ir!(ir_plt, modules)
fresh = CallGraph.start(module_info_plt: module_info_plt)
Enum.each(modules, &CallGraph.build_for_module(fresh, ir_plt, &1))

calls = fn call_graph ->
  for {{from, _, _}, {to, _, _}} = edge <- CallGraph.edges(call_graph),
      from in modules and to in modules and from != to,
      into: MapSet.new(),
      do: edge
end

missing = MapSet.difference(calls.(fresh), calls.(saved))
IO.puts("#{length(modules)} modules; calls missing from the saved graph: #{MapSet.size(missing)}")
Enum.each(missing, fn {from, to} -> IO.puts("  #{inspect(from)} -> #{inspect(to)}") end)
