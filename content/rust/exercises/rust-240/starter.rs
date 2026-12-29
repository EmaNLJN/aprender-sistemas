use std::cell::RefCell;
use std::rc::{Rc, Weak};

struct Persona {
    numero: i32,
    jefa: RefCell<Option<Rc<Persona>>>,
    equipo: RefCell<Vec<Rc<Persona>>>,
}

fn persona(numero: i32) -> Rc<Persona> {
    Rc::new(Persona { numero, jefa: RefCell::new(None), equipo: RefCell::new(vec![]) })
}

fn contratar(jefa: &Rc<Persona>, nueva: &Rc<Persona>) {
    *nueva.jefa.borrow_mut() = Some(Rc::clone(jefa));
    jefa.equipo.borrow_mut().push(Rc::clone(nueva));
}

fn jefa_de(persona: &Persona) -> Option<i32> {
    let jefa = persona.jefa.borrow().clone();
    if let Some(jefa) = jefa {
        return Some(jefa.numero);
    }
    None
}