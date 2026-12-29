use std::collections::HashMap;

fn armar_indice(libro: &[&str]) -> HashMap<String, Vec<i32>> {
    todo!("página por página, palabra por palabra")
}

// Ya está hecha: arma el índice, y entrega las páginas de una palabra. Si no está, ninguna.
fn paginas_de(libro: &[&str], palabra: &str) -> Vec<i32> {
    let indice = armar_indice(libro);
    if let Some(paginas) = indice.get(&palabra.to_lowercase()) {
        return paginas.to_vec();
    }
    vec![]
}