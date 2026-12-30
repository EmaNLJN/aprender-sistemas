fn en_comun(una: &str, otra: &str) -> usize {
    una.bytes().zip(otra.bytes()).take_while(|(a, b)| a == b).count()
}

fn letras_justas(palabras: &str) -> usize {
    let mut ordenadas: Vec<&str> = palabras.split_whitespace().collect();
    ordenadas.sort_unstable();
    let mut total = 0;
    for (i, palabra) in ordenadas.iter().enumerate() {
        let mut compartidas = 0;
        if i > 0 {
            compartidas = en_comun(palabra, ordenadas[i - 1]);
        }
        if i + 1 < ordenadas.len() {
            compartidas = compartidas.max(en_comun(palabra, ordenadas[i + 1]));
        }
        total += palabra.len().min(compartidas + 1);
    }
    total
}
