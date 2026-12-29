use std::rc::Rc;

fn repartir_llaves(primera: &Rc<Vec<i32>>, amigos: usize) -> Vec<Rc<Vec<i32>>> {
    let mut nuevas = Vec::new();
    for _ in 0..amigos {
        nuevas.push(Rc::clone(primera));
    }
    nuevas
}