# Setzt name/hinweis/gruppe-Werte in Zutatenzeilen in Anführungszeichen,
# damit Kommas im Text YAML nicht durcheinanderbringen.
ARGV.each do |f|
  t = File.read(f, encoding: 'UTF-8')
  neu = t.lines.map do |l|
    next l unless l =~ /^\s*- \{.*\}\s*$/
    innen = l[/\{(.*)\}/, 1]
    teile = innen.split(/,\s*(?=(?:menge|einheit|name|hinweis|gruppe):)/)
    teile = teile.map do |p|
      k, v = p.split(': ', 2)
      v = v.strip
      if %w[name hinweis gruppe einheit].include?(k) && !v.start_with?('"')
        v = '"' + v.gsub('"', '\"') + '"'
      end
      "#{k}: #{v}"
    end
    l.sub(/\{.*\}/, '{' + teile.join(', ') + '}')
  end.join
  File.write(f, neu)
end
