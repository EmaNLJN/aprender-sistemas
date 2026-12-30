use std::collections::VecDeque;

fn renglon_de_arriba(teclas: &str, ancho: usize, alto: usize) -> String {
    let mut pantalla = VecDeque::from([String::new()]);
    for tecla in teclas.chars() {
        let actual = pantalla.back_mut().unwrap();
        if tecla == '<' {
            actual.pop();
        } else if tecla != '/' && actual.len() < ancho {
            actual.push(tecla);
        } else {
            let mut nuevo = String::new();
            if tecla != '/' {
                nuevo.push(tecla);
            }
            pantalla.push_back(nuevo);
            if pantalla.len() > alto {
                pantalla.pop_front();
            }
        }
    }
    pantalla.pop_front().unwrap()
}
