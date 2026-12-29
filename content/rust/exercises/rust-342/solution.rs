fn se_lee_igual(frase: &str) -> bool {
    let mut derecho = String::new();
    let mut reves = String::new();
    for letra in frase.to_lowercase().chars() {
        if letra.is_alphabetic() {
            derecho.push(letra);
            reves.insert(0, letra);
        }
    }
    derecho == reves
}