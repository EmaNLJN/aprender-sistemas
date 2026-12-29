struct Teclado {
    guardadas: Vec<char>,
    esperan: Vec<usize>,
}

fn pedir_tecla(teclado: &mut Teclado, programa: usize) -> Option<char> {
    if !teclado.guardadas.is_empty() {
        return Some(teclado.guardadas.remove(0));
    }
    teclado.esperan.push(programa);
    None
}

fn llego_tecla(teclado: &mut Teclado, tecla: char) -> Option<usize> {
    if !teclado.esperan.is_empty() {
        return Some(teclado.esperan.remove(0));
    }
    teclado.guardadas.push(tecla);
    None
}