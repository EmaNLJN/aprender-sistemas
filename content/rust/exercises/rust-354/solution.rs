use std::collections::HashMap;

fn contar(votos: &[&str]) -> HashMap<String, i32> {
    let mut cuenta = HashMap::new();
    for gusto in votos {
        let palitos = cuenta.entry(gusto.to_string()).or_insert(0);
        *palitos = *palitos + 1;
    }
    cuenta
}