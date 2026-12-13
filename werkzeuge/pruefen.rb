require 'yaml'
ok = true
ARGV.each do |f|
  t = File.read(f, encoding: "UTF-8")
  fm = t[/\A---\n(.*?)\n---\n/m, 1]
  begin
    d = YAML.safe_load(fm)
  rescue => e
    puts "#{f}: YAML-Fehler #{e.message}"; ok = false; next
  end
  %w[title kategorie portionen zutaten].each { |k| (puts "#{f}: fehlt #{k}"; ok = false) unless d[k] }
  (d['zutaten'] || []).each do |z|
    extra = z.keys - %w[menge einheit name hinweis gruppe]
    bad = extra.any? || (z['menge'] && !z['menge'].is_a?(Numeric)) || z.values.any?(&:nil?)
    (puts "#{f}: Zutat fehlerhaft #{z.inspect}"; ok = false) if bad
  end
end
puts(ok ? "alles ok" : "FEHLER")
