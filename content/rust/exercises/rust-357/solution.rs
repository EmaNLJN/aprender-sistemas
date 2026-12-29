use std::collections::HashMap;

fn armar_indice(libro: &[&str]) -> HashMap<String, Vec<i32>> {
    let mut indice = HashMap::new();
    let mut pagina = 1;
    for texto in libro {
        for palabra in texto.split_whitespace() {
            let paginas = indice.entry(palabra.to_lowercase()).or_insert(vec![]);
            if !paginas.contains(&pagina) {
                paginas.push(pagina);
            }
        }
        pagina = pagina + 1;
    }
    indice
}

// Ya está hecha: arma el índice, y entrega las páginas de una palabra. Si no está, ninguna.
fn paginas_de(libro: &[&str], palabra: &str) -> Vec<i32> {
    let indice = armar_indice(libro);
    if let Some(paginas) = indice.get(&palabra.to_lowercase()) {
        return paginas.to_vec();
    }
    vec![]
}