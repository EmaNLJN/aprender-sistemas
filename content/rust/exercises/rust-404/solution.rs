fn texto_final(teclas: &str) -> String {
    let mut texto = String::new();
    let mut hechos: Vec<(char, char)> = Vec::new();
    let mut deshechos: Vec<(char, char)> = Vec::new();
    for tecla in teclas.chars() {
        match tecla {
            '<' => {
                if let Some((accion, letra)) = hechos.pop() {
                    if accion == '+' { texto.pop(); } else { texto.push(letra); }
                    deshechos.push((accion, letra));
                }
            }
            '>' => {
                if let Some((accion, letra)) = deshechos.pop() {
                    if accion == '+' { texto.push(letra); } else { texto.pop(); }
                    hechos.push((accion, letra));
                }
            }
            '-' => {
                if let Some(letra) = texto.pop() {
                    hechos.push(('-', letra));
                    deshechos.clear();
                }
            }
            letra => {
                texto.push(letra);
                hechos.push(('+', letra));
                deshechos.clear();
            }
        }
    }
    texto
}
